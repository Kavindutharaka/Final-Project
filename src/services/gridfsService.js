const mongoose = require('mongoose');
const { GridFSBucket } = require('mongodb');
// Use ObjectId from Mongoose's bundled driver to avoid BSON version mismatch
// when using mongoose.connection.db for direct collection operations.
const { ObjectId } = mongoose.mongo;
const logger = require('../utils/logger');
const encryptionService = require('./encryptionService');

let bucket = null;

/**
 * Initialize GridFS bucket
 * Call after MongoDB connection is established
 */
const initGridFS = () => {
  if (!mongoose.connection.db) {
    throw new Error('MongoDB connection not established');
  }

  bucket = new GridFSBucket(mongoose.connection.db, {
    bucketName: 'images',
  });

  logger.info('GridFS bucket initialized');
  return bucket;
};

/**
 * Get GridFS bucket instance
 */
const getBucket = () => {
  if (!bucket) {
    initGridFS();
  }
  return bucket;
};

/**
 * Upload file to GridFS with optional encryption.
 * Uses direct collection inserts instead of GridFSBucketWriteStream to avoid
 * a known hang in MongoDB driver v6 where the stream's _final() callback never
 * fires when auto-creating GridFS indexes on first use.
 * @param {Buffer} buffer - File buffer
 * @param {string} filename - File name
 * @param {Object} options - Upload options
 * @returns {Promise<Object>} Upload result with file ID and encryption IV
 */
const uploadFile = async (buffer, filename, options = {}) => {
  const {
    contentType = 'image/jpeg',
    metadata = {},
    encrypt = true,
    bucket: bucketName = 'images',
  } = options;

  logger.info(`[DEBUG] GRIDFS uploadFile START — filename=${filename} | inputSize=${buffer.length}B | encrypt=${encrypt} | bucket=${bucketName}`);

  try {
    const db = mongoose.connection.db;
    logger.info('[DEBUG] GRIDFS — db OK');

    let dataToUpload = buffer;
    let encryptionIV = null;

    if (encrypt) {
      logger.info('[DEBUG] GRIDFS — encrypting buffer...');
      const encrypted = encryptionService.encryptBuffer(buffer);
      dataToUpload = encrypted.encryptedData;
      encryptionIV = encrypted.iv;
      logger.info(`[DEBUG] GRIDFS — encryption done | encryptedSize=${dataToUpload.length}B | iv=${encryptionIV}`);
    }

    const fileId = new ObjectId();
    const chunkSize = 255 * 1024; // 255KB — standard GridFS chunk size

    // Split buffer into GridFS-compatible chunks
    const chunks = [];
    for (let i = 0; i * chunkSize < dataToUpload.length; i++) {
      const start = i * chunkSize;
      chunks.push({
        files_id: fileId,
        n: i,
        data: dataToUpload.slice(start, start + chunkSize),
      });
    }

    logger.info(`[DEBUG] GRIDFS — inserting ${chunks.length} chunk(s) into ${bucketName}.chunks...`);
    if (chunks.length > 0) {
      await db.collection(`${bucketName}.chunks`).insertMany(chunks);
    }
    logger.info('[DEBUG] GRIDFS — chunks inserted OK');

    logger.info(`[DEBUG] GRIDFS — inserting file metadata into ${bucketName}.files...`);
    await db.collection(`${bucketName}.files`).insertOne({
      _id: fileId,
      length: dataToUpload.length,
      chunkSize,
      uploadDate: new Date(),
      filename,
      contentType,
      metadata: {
        ...metadata,
        encrypted: encrypt,
        encryptionAlgorithm: encrypt ? encryptionService.ALGORITHM : null,
        uploadedAt: new Date(),
      },
    });
    logger.info(`[DEBUG] GRIDFS — upload complete | id=${fileId}`);

    return {
      fileId,
      filename,
      contentType,
      size: dataToUpload.length,
      originalSize: buffer.length,
      iv: encryptionIV,
    };
  } catch (error) {
    logger.error(`[DEBUG] GRIDFS uploadFile CATCH — ${filename}:`, error);
    throw error;
  }
};

/**
 * Download file from GridFS with optional decryption.
 * Uses direct collection reads to stay consistent with uploadFile and avoid
 * GridFSBucket BSON version mismatch with mongoose.connection.db.
 * @param {ObjectId|string} fileId - GridFS file ID
 * @param {string} encryptionIV - Encryption IV (if encrypted)
 * @returns {Promise<Buffer>} File buffer
 */
const downloadFile = async (fileId, encryptionIV = null) => {
  try {
    const db = mongoose.connection.db;
    const id = typeof fileId === 'string' ? new ObjectId(fileId) : fileId;

    // Get file metadata
    const fileInfo = await db.collection('images.files').findOne({ _id: id });
    if (!fileInfo) {
      throw new Error('File not found');
    }

    // Read all chunks in order
    const chunkDocs = await db.collection('images.chunks')
      .find({ files_id: id })
      .sort({ n: 1 })
      .toArray();

    if (chunkDocs.length === 0) {
      throw new Error('File chunks not found');
    }

    // Concatenate chunks — data may be stored as BSON Binary, convert to Buffer
    let buffer = Buffer.concat(
      chunkDocs.map((c) => (Buffer.isBuffer(c.data) ? c.data : Buffer.from(c.data.buffer || c.data)))
    );

    // Decrypt if necessary
    if (fileInfo.metadata?.encrypted && encryptionIV) {
      buffer = encryptionService.decryptBuffer(buffer, encryptionIV);
    }

    return buffer;
  } catch (error) {
    logger.error('Error downloading from GridFS:', error);
    throw error;
  }
};

/**
 * Download file as stream (for serving files)
 * @param {ObjectId|string} fileId - GridFS file ID
 * @returns {GridFSBucketReadStream} Download stream
 */
const downloadFileStream = (fileId) => {
  const gridBucket = getBucket();
  const id = typeof fileId === 'string' ? new ObjectId(fileId) : fileId;
  return gridBucket.openDownloadStream(id);
};

/**
 * Delete file from GridFS
 * @param {ObjectId|string} fileId - GridFS file ID
 */
const deleteFile = async (fileId) => {
  try {
    const gridBucket = getBucket();
    const id = typeof fileId === 'string' ? new ObjectId(fileId) : fileId;

    await gridBucket.delete(id);
    logger.info(`File deleted from GridFS: ${id}`);
  } catch (error) {
    logger.error('Error deleting from GridFS:', error);
    throw error;
  }
};

/**
 * Get file info from GridFS
 * @param {ObjectId|string} fileId - GridFS file ID
 * @returns {Promise<Object|null>} File info or null if not found
 */
const getFileInfo = async (fileId) => {
  try {
    const gridBucket = getBucket();
    const id = typeof fileId === 'string' ? new ObjectId(fileId) : fileId;

    const files = await gridBucket.find({ _id: id }).toArray();
    return files.length > 0 ? files[0] : null;
  } catch (error) {
    logger.error('Error getting file info from GridFS:', error);
    throw error;
  }
};

/**
 * Check if file exists in GridFS
 * @param {ObjectId|string} fileId - GridFS file ID
 * @returns {Promise<boolean>} Whether file exists
 */
const fileExists = async (fileId) => {
  const info = await getFileInfo(fileId);
  return info !== null;
};

/**
 * List files in GridFS with optional filter
 * @param {Object} filter - MongoDB filter
 * @param {Object} options - Query options
 * @returns {Promise<Array>} Array of file info objects
 */
const listFiles = async (filter = {}, options = {}) => {
  try {
    const gridBucket = getBucket();
    const { limit = 100, skip = 0, sort = { uploadDate: -1 } } = options;

    const cursor = gridBucket.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit);

    return cursor.toArray();
  } catch (error) {
    logger.error('Error listing files from GridFS:', error);
    throw error;
  }
};

/**
 * Delete multiple files from GridFS
 * @param {Array<ObjectId|string>} fileIds - Array of file IDs
 */
const deleteMultipleFiles = async (fileIds) => {
  const results = await Promise.allSettled(
    fileIds.map((id) => deleteFile(id))
  );

  const failed = results.filter((r) => r.status === 'rejected');
  if (failed.length > 0) {
    logger.warn(`Failed to delete ${failed.length} files from GridFS`);
  }

  return {
    deleted: results.filter((r) => r.status === 'fulfilled').length,
    failed: failed.length,
  };
};

module.exports = {
  initGridFS,
  getBucket,
  uploadFile,
  downloadFile,
  downloadFileStream,
  deleteFile,
  getFileInfo,
  fileExists,
  listFiles,
  deleteMultipleFiles,
};
