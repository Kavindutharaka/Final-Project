const { authenticate, optionalAuth, authorize, generateToken, verifyToken, checkOwnership } = require('./auth');
const { ApiError, notFoundHandler, errorHandler, asyncHandler, createError } = require('./errorHandler');
const { apiLimiter, authLimiter, uploadLimiter, imageLimiter, createRateLimiter } = require('./rateLimiter');
const { uploadSingle, uploadMultiple, handleUpload, validateImageDimensions, calculateChecksum } = require('./upload');
const { validate, validationRules, withValidation } = require('./validation');

module.exports = {
  // Auth middleware
  authenticate,
  optionalAuth,
  authorize,
  generateToken,
  verifyToken,
  checkOwnership,

  // Error handling
  ApiError,
  notFoundHandler,
  errorHandler,
  asyncHandler,
  createError,

  // Rate limiting
  apiLimiter,
  authLimiter,
  uploadLimiter,
  imageLimiter,
  createRateLimiter,

  // File upload
  uploadSingle,
  uploadMultiple,
  handleUpload,
  validateImageDimensions,
  calculateChecksum,

  // Validation
  validate,
  validationRules,
  withValidation,
};
