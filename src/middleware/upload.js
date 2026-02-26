const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const config = require('../config');
const { createError } = require('./errorHandler');
const logger = require('../utils/logger');

/**
 * File filter to validate uploaded files
 */
const fileFilter = (req, file, cb) => {
  // Check if file type is allowed
  if (!config.upload.allowedTypes.includes(file.mimetype)) {
    logger.warn(`Invalid file type upload attempt: ${file.mimetype}`);
    return cb(
      createError.unsupportedMedia(`Invalid file type. Allowed types: ${config.upload.allowedTypes.join(', ')}`),
      false
    );
  }

  // Check file extension
  const allowedExtensions = ['.jpg', '.jpeg', '.png'];
  const ext = path.extname(file.originalname).toLowerCase();

  if (!allowedExtensions.includes(ext)) {
    logger.warn(`Invalid file extension upload attempt: ${ext}`);
    return cb(
      createError.unsupportedMedia(`Invalid file extension. Allowed: ${allowedExtensions.join(', ')}`),
      false
    );
  }

  cb(null, true);
};

/**
 * Generate unique filename
 */
const generateFilename = (file) => {
  const uniqueSuffix = crypto.randomBytes(16).toString('hex');
  const ext = path.extname(file.originalname).toLowerCase();
  return `${Date.now()}-${uniqueSuffix}${ext}`;
};

/**
 * Memory storage configuration (for processing before GridFS)
 */
const memoryStorage = multer.memoryStorage();

/**
 * Create multer upload middleware
 */
const createUploader = (options = {}) => {
  const defaultOptions = {
    storage: memoryStorage,
    fileFilter,
    limits: {
      fileSize: options.maxSize || config.upload.maxFileSize,
      files: options.maxFiles || 1,
    },
  };

  return multer({ ...defaultOptions, ...options });
};

// Single image upload middleware
const uploadSingle = createUploader().single('image');

// Multiple images upload middleware (for future batch processing)
const uploadMultiple = createUploader({ maxFiles: 5 }).array('images', 5);

/**
 * Wrapper middleware to handle multer errors
 */
const handleUpload = (uploadMiddleware) => {
  return (req, res, next) => {
    uploadMiddleware(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return next(createError.tooLarge(`File size exceeds ${config.upload.maxFileSize / (1024 * 1024)}MB limit`));
          }
          if (err.code === 'LIMIT_FILE_COUNT') {
            return next(createError.badRequest('Too many files uploaded'));
          }
          if (err.code === 'LIMIT_UNEXPECTED_FILE') {
            return next(createError.badRequest('Unexpected file field'));
          }
        }
        return next(err);
      }

      // Validate that file was actually uploaded
      if (!req.file && !req.files) {
        return next(createError.badRequest('No file uploaded'));
      }

      next();
    });
  };
};

/**
 * Validate image dimensions middleware
 */
const validateImageDimensions = (options = {}) => {
  const { minWidth = 100, minHeight = 100, maxWidth = 4096, maxHeight = 4096 } = options;

  return async (req, res, next) => {
    try {
      if (!req.file) {
        return next();
      }

      const sharp = require('sharp');
      const metadata = await sharp(req.file.buffer).metadata();

      req.file.width = metadata.width;
      req.file.height = metadata.height;

      if (metadata.width < minWidth || metadata.height < minHeight) {
        return next(
          createError.badRequest(`Image dimensions too small. Minimum: ${minWidth}x${minHeight}px`)
        );
      }

      if (metadata.width > maxWidth || metadata.height > maxHeight) {
        return next(
          createError.badRequest(`Image dimensions too large. Maximum: ${maxWidth}x${maxHeight}px`)
        );
      }

      next();
    } catch (error) {
      logger.error('Error validating image dimensions:', error);
      next(createError.badRequest('Unable to process image. Please ensure it is a valid image file.'));
    }
  };
};

/**
 * Calculate file checksum
 */
const calculateChecksum = (buffer) => {
  return crypto.createHash('md5').update(buffer).digest('hex');
};

module.exports = {
  createUploader,
  uploadSingle,
  uploadMultiple,
  handleUpload,
  validateImageDimensions,
  generateFilename,
  calculateChecksum,
  fileFilter,
};
