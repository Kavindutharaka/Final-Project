const logger = require('../utils/logger');
const config = require('../config');

/**
 * Custom API Error class
 */
class ApiError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Not Found Error Handler (404)
 */
const notFoundHandler = (req, res, next) => {
  const error = new ApiError(404, `Route not found: ${req.originalUrl}`);
  next(error);
};

/**
 * Global Error Handler Middleware
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let details = err.details || null;

  // Handle specific error types
  if (err.name === 'ValidationError') {
    // Mongoose validation error
    statusCode = 400;
    message = 'Validation Error';
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err.name === 'CastError') {
    // Mongoose cast error (invalid ObjectId)
    statusCode = 400;
    message = 'Invalid ID format';
    details = { field: err.path, value: err.value };
  } else if (err.code === 11000) {
    // Mongoose duplicate key error
    statusCode = 409;
    message = 'Duplicate entry';
    const field = Object.keys(err.keyValue)[0];
    details = { field, value: err.keyValue[field] };
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    message = getMulterErrorMessage(err);
  }

  // Log error
  if (statusCode >= 500) {
    logger.logError(err, req);
  } else {
    logger.warn(`Client error: ${message}`, {
      statusCode,
      path: req.path,
      method: req.method,
    });
  }

  // Build response
  const response = {
    success: false,
    error: getErrorType(statusCode),
    message,
  };

  // Include details in development or for client errors
  if (details) {
    response.details = details;
  }

  // Include stack trace in development
  if (config.nodeEnv === 'development' && statusCode >= 500) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};

/**
 * Get error type from status code
 */
function getErrorType(statusCode) {
  const errorTypes = {
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    409: 'Conflict',
    413: 'Payload Too Large',
    415: 'Unsupported Media Type',
    422: 'Unprocessable Entity',
    429: 'Too Many Requests',
    500: 'Internal Server Error',
    502: 'Bad Gateway',
    503: 'Service Unavailable',
  };

  return errorTypes[statusCode] || 'Error';
}

/**
 * Get user-friendly Multer error message
 */
function getMulterErrorMessage(err) {
  const messages = {
    LIMIT_FILE_SIZE: 'File size exceeds the maximum allowed limit',
    LIMIT_FILE_COUNT: 'Too many files uploaded',
    LIMIT_FIELD_KEY: 'Field name too long',
    LIMIT_FIELD_VALUE: 'Field value too long',
    LIMIT_FIELD_COUNT: 'Too many fields',
    LIMIT_UNEXPECTED_FILE: 'Unexpected file field',
  };

  return messages[err.code] || 'File upload error';
}

/**
 * Async handler wrapper to catch errors in async route handlers
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * Create standardized error responses
 */
const createError = {
  badRequest: (message, details = null) => new ApiError(400, message, details),
  unauthorized: (message = 'Authentication required') => new ApiError(401, message),
  forbidden: (message = 'Access denied') => new ApiError(403, message),
  notFound: (message = 'Resource not found') => new ApiError(404, message),
  conflict: (message, details = null) => new ApiError(409, message, details),
  tooLarge: (message = 'File too large') => new ApiError(413, message),
  unsupportedMedia: (message = 'Unsupported file type') => new ApiError(415, message),
  unprocessable: (message, details = null) => new ApiError(422, message, details),
  tooManyRequests: (message = 'Too many requests') => new ApiError(429, message),
  internal: (message = 'Internal server error') => new ApiError(500, message),
  serviceUnavailable: (message = 'Service temporarily unavailable') => new ApiError(503, message),
};

module.exports = {
  ApiError,
  notFoundHandler,
  errorHandler,
  asyncHandler,
  createError,
};
