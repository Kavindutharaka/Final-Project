const express = require('express');
const router = express.Router();
const { imageController } = require('../controllers');
const {
  authenticate,
  uploadLimiter,
  imageLimiter,
  uploadSingle,
  handleUpload,
  validateImageDimensions,
} = require('../middleware');
const { validationRules, withValidation } = require('../middleware/validation');

/**
 * @route   POST /api/upload
 * @desc    Upload image and process to anime style
 * @access  Private
 */
router.post(
  '/upload',
  authenticate,
  uploadLimiter,
  handleUpload(uploadSingle),
  validateImageDimensions(),
  withValidation(validationRules.uploadMetadata),
  imageController.uploadImage
);

/**
 * @route   GET /api/image/:id
 * @desc    Get image file by ID
 * @access  Public — the UUID public ID acts as the access token (unguessable)
 * @query   type - 'original', 'anime', or 'thumbnail' (default: 'anime')
 */
router.get(
  '/image/:id',
  imageLimiter,
  withValidation(validationRules.imageId),
  imageController.getImage
);

/**
 * @route   GET /api/image/:id/info
 * @desc    Get image metadata
 * @access  Private (owner or public image)
 */
router.get(
  '/image/:id/info',
  authenticate,
  withValidation(validationRules.imageId),
  imageController.getImageInfo
);

/**
 * @route   PUT /api/image/:id
 * @desc    Update image metadata
 * @access  Private (owner only)
 */
router.put(
  '/image/:id',
  authenticate,
  withValidation(validationRules.imageId),
  withValidation(validationRules.updateImage),
  imageController.updateImage
);

/**
 * @route   DELETE /api/image/:id
 * @desc    Delete image
 * @access  Private (owner only)
 * @query   permanent - 'true' for permanent delete
 */
router.delete(
  '/image/:id',
  authenticate,
  withValidation(validationRules.imageId),
  imageController.deleteImage
);

/**
 * @route   POST /api/image/:id/retry
 * @desc    Retry failed image processing
 * @access  Private (owner only)
 */
router.post(
  '/image/:id/retry',
  authenticate,
  uploadLimiter,
  withValidation(validationRules.imageId),
  imageController.retryProcessing
);

module.exports = router;
