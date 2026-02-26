const mongoose = require('mongoose');
const { GridFSBucket, ObjectId } = require('mongodb');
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
 * Upload file to GridFS with optional encryption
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
  } = options;

  logger.info(`[DEBUG] GRIDFS uploadFile START — filename=${filename} | inputSize=${buffer.length}B | encrypt=${encrypt}`);

  try {
    const gridBucket = getBucket();
    logger.info('[DEBUG] GRIDFS — bucket OK');

    let dataToUpload = buffer;
    let encryptionIV = null;

    // Encrypt data if requested
    if (encrypt) {
      logger.info('[DEBUG] GRIDFS — encrypting buffer...');
      const encrypted = encryptionService.encryptBuffer(buffer);
      dataToUpload = encrypted.encryptedData;
      encryptionIV = encrypted.iv;
      logger.info(`[DEBUG] GRIDFS — encryption done | encryptedSize=${dataToUpload.length}B | iv=${encryptionIV}`);
    }

    // Upload to GridFS
    logger.info('[DEBUG] GRIDFS — opening upload stream...');
    const uploadStream = gridBucket.openUploadStream(filename, {
      contentType,
      metadata: {
        ...metadata,
        encrypted: encrypt,
        encryptionAlgorithm: encrypt ? encryptionService.ALGORITHM : null,
        uploadedAt: new Date(),
      },
    });
    logger.info(`[DEBUG] GRIDFS — upload stream opened | id=${uploadStream.id}`);

    // Write buffer directly — avoids Readable.from().pipe() which can silently
    // hang if the 'finish' event is never emitted on the upload stream.
    return new Promise((resolve, reject) => {
      uploadStream.on('error', (error) => {
        logger.error(`[DEBUG] GRIDFS — upload stream ERROR for ${filename}:`, error);
        reject(error);
      });
      uploadStream.on('finish', () => {
        logger.info(`[DEBUG] GRIDFS — upload stream FINISH for ${filename} | id=${uploadStream.id}`);
        resolve({
          fileId: uploadStream.id,
          filename,
          contentType,
          size: dataToUpload.length,
          originalSize: buffer.length,
          iv: encryptionIV,
        });
      });
      logger.info(`[DEBUG] GRIDFS — calling uploadStream.end() with ${dataToUpload.length}B...`);
      uploadStream.end(dataToUpload);
    });
  } catch (error) {
    logger.error(`[DEBUG] GRIDFS uploadFile CATCH — ${filename}:`, error);
    throw error;
  }
};

/**
 * Download file from GridFS with optional decryption
 * @param {ObjectId|string} fileId - GridFS file ID
 * @param {string} encryptionIV - Encryption IV (if encrypted)
 * @returns {Promise<Buffer>} File buffer
 */
const downloadFile = async (fileId, encryptionIV = null) => {
  try {
    const gridBucket = getBucket();
    const id = typeof fileId === 'string' ? new ObjectId(fileId) : fileId;

    // Get file info first
    const files = await gridBucket.find({ _id: id }).toArray();

    if (files.length === 0) {
      throw new Error('File not found');
    }

    const fileInfo = files[0];
    const isEncrypted = fileInfo.metadata?.encrypted;

    // Download file
    const downloadStream = gridBucket.openDownloadStream(id);
    const chunks = [];

    return new Promise((resolve, reject) => {
      downloadStream
        .on('data', (chunk) => chunks.push(chunk))
        .on('error', (error) => {
          logger.error('GridFS download error:', error);
          reject(error);
        })
        .on('end', () => {
          let buffer = Buffer.concat(chunks);

          // Decrypt if necessary
          if (isEncrypted && encryptionIV) {
            buffer = encryptionService.decryptBuffer(buffer, encryptionIV);
          }

          resolve(buffer);
        });
    });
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
