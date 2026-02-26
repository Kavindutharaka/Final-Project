const sharp = require('sharp');
const logger = require('../utils/logger');
const gridfsService = require('./gridfsService');
const encryptionService = require('./encryptionService');

/**
 * Process and resize image
 * @param {Buffer} buffer - Image buffer
 * @param {Object} options - Processing options
 * @returns {Promise<Buffer>} Processed image buffer
 */
const processImage = async (buffer, options = {}) => {
  const {
    maxWidth = 1024,
    maxHeight = 1024,
    quality = 85,
    format = 'jpeg',
  } = options;

  try {
    let processor = sharp(buffer);

    // Get metadata
    const metadata = await processor.metadata();

    // Resize if necessary
    if (metadata.width > maxWidth || metadata.height > maxHeight) {
      processor = processor.resize(maxWidth, maxHeight, {
        fit: 'inside',
        withoutEnlargement: true,
      });
    }

    // Convert format and set quality
    if (format === 'jpeg' || format === 'jpg') {
      processor = processor.jpeg({ quality });
    } else if (format === 'png') {
      processor = processor.png({ compressionLevel: 9 });
    } else if (format === 'webp') {
      processor = processor.webp({ quality });
    }

    return processor.toBuffer();
  } catch (error) {
    logger.error('Error processing image:', error);
    throw new Error('Failed to process image');
  }
};

/**
 * Generate thumbnail from image
 * @param {Buffer} buffer - Image buffer
 * @param {Object} options - Thumbnail options
 * @returns {Promise<Buffer>} Thumbnail buffer
 */
const generateThumbnail = async (buffer, options = {}) => {
  const {
    width = 200,
    height = 200,
    fit = 'cover',
    quality = 80,
  } = options;

  try {
    return sharp(buffer)
      .resize(width, height, {
        fit,
        position: 'center',
      })
      .jpeg({ quality })
      .toBuffer();
  } catch (error) {
    logger.error('Error generating thumbnail:', error);
    throw new Error('Failed to generate thumbnail');
  }
};

/**
 * Get image metadata
 * @param {Buffer} buffer - Image buffer
 * @returns {Promise<Object>} Image metadata
 */
const getImageMetadata = async (buffer) => {
  try {
    const metadata = await sharp(buffer).metadata();
    return {
      width: metadata.width,
      height: metadata.height,
      format: metadata.format,
      size: buffer.length,
      hasAlpha: metadata.hasAlpha,
      space: metadata.space,
      channels: metadata.channels,
      density: metadata.density,
    };
  } catch (error) {
    logger.error('Error getting image metadata:', error);
    throw new Error('Failed to read image metadata');
  }
};

/**
 * Convert buffer to base64
 * @param {Buffer} buffer - Image buffer
 * @returns {string} Base64 encoded string
 */
const bufferToBase64 = (buffer) => {
  return buffer.toString('base64');
};

/**
 * Convert base64 to buffer
 * @param {string} base64 - Base64 encoded string
 * @returns {Buffer} Buffer
 */
const base64ToBuffer = (base64) => {
  // Remove data URI prefix if present
  const base64Data = base64.replace(/^data:image\/\w+;base64,/, '');
  return Buffer.from(base64Data, 'base64');
};

/**
 * Store image in GridFS with encryption
 * @param {Buffer} buffer - Image buffer
 * @param {string} filename - Filename
 * @param {Object} options - Storage options
 * @returns {Promise<Object>} Storage result
 */
const storeImage = async (buffer, filename, options = {}) => {
  const {
    contentType = 'image/jpeg',
    metadata = {},
    encrypt = true,
  } = options;

  try {
    const result = await gridfsService.uploadFile(buffer, filename, {
      contentType,
      metadata,
      encrypt,
    });

    return result;
  } catch (error) {
    logger.error('Error storing image:', error);
    throw new Error('Failed to store image');
  }
};

/**
 * Retrieve image from GridFS with decryption
 * @param {string} fileId - GridFS file ID
 * @param {string} iv - Encryption IV
 * @returns {Promise<Buffer>} Image buffer
 */
const retrieveImage = async (fileId, iv = null) => {
  try {
    return gridfsService.downloadFile(fileId, iv);
  } catch (error) {
    logger.error('Error retrieving image:', error);
    throw new Error('Failed to retrieve image');
  }
};

/**
 * Delete image from GridFS
 * @param {string} fileId - GridFS file ID
 */
const deleteImage = async (fileId) => {
  try {
    await gridfsService.deleteFile(fileId);
  } catch (error) {
    logger.error('Error deleting image:', error);
    throw new Error('Failed to delete image');
  }
};

/**
 * Validate image file
 * @param {Buffer} buffer - Image buffer
 * @returns {Promise<Object>} Validation result
 */
const validateImage = async (buffer) => {
  try {
    const metadata = await getImageMetadata(buffer);

    const errors = [];

    // Check format
    const allowedFormats = ['jpeg', 'jpg', 'png', 'webp'];
    if (!allowedFormats.includes(metadata.format)) {
      errors.push(`Invalid format: ${metadata.format}. Allowed: ${allowedFormats.join(', ')}`);
    }

    // Check dimensions
    if (metadata.width < 100 || metadata.height < 100) {
      errors.push('Image too small. Minimum dimensions: 100x100 pixels');
    }

    if (metadata.width > 4096 || metadata.height > 4096) {
      errors.push('Image too large. Maximum dimensions: 4096x4096 pixels');
    }

    return {
      valid: errors.length === 0,
      metadata,
      errors,
    };
  } catch (error) {
    return {
      valid: false,
      metadata: null,
      errors: ['Unable to read image. Please ensure it is a valid image file.'],
    };
  }
};

/**
 * Optimize image for processing
 * @param {Buffer} buffer - Image buffer
 * @returns {Promise<Buffer>} Optimized image buffer
 */
const optimizeForProcessing = async (buffer) => {
  try {
    // Resize to optimal size for GAN processing
    return sharp(buffer)
      .resize(512, 512, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 90 })
      .toBuffer();
  } catch (error) {
    logger.error('Error optimizing image:', error);
    throw new Error('Failed to optimize image');
  }
};

// TODO: Add watermarking support
// const addWatermark = async (buffer, watermarkOptions) => {
//   // Add watermark to image
// };

// TODO: Add EXIF extraction
// const extractExif = async (buffer) => {
//   // Extract EXIF data from image
// };

module.exports = {
  processImage,
  generateThumbnail,
  getImageMetadata,
  bufferToBase64,
  base64ToBuffer,
  storeImage,
  retrieveImage,
  deleteImage,
  validateImage,
  optimizeForProcessing,
};
