const rateLimit = require('express-rate-limit');
const config = require('../config');
const logger = require('../utils/logger');

/**
 * Create a rate limiter with custom options
 * @param {Object} options - Rate limiter options
 * @returns {Function} Rate limiter middleware
 */
const createRateLimiter = (options = {}) => {
  const defaultOptions = {
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: 'Too Many Requests',
      message: 'You have exceeded the rate limit. Please try again later.',
    },
    handler: (req, res, next, options) => {
      logger.warn('Rate limit exceeded', {
        ip: req.ip,
        path: req.path,
        userId: req.user?.id,
      });
      res.status(options.statusCode).json(options.message);
    },
    skip: (req) => {
      // Skip rate limiting for health checks
      return req.path === '/health' || req.path === '/api/health';
    },
    keyGenerator: (req) => {
      // Use user ID if authenticated, otherwise use IP
      return req.user?.id || req.ip;
    },
  };

  return rateLimit({ ...defaultOptions, ...options });
};

// General API rate limiter
const apiLimiter = createRateLimiter();

// Stricter rate limiter for authentication endpoints
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 requests per window
  message: {
    success: false,
    error: 'Too Many Requests',
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

// Rate limiter for upload endpoints (more restrictive)
const uploadLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 30, // 30 uploads per hour
  message: {
    success: false,
    error: 'Too Many Requests',
    message: 'Upload limit reached. Please try again later.',
  },
});

// Rate limiter for image retrieval
const imageLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 100, // 100 image requests per minute
  message: {
    success: false,
    error: 'Too Many Requests',
    message: 'Too many image requests. Please slow down.',
  },
});

// Slow down limiter for repeated failed attempts
const slowDown = require('express-rate-limit');
const createSlowDown = (options = {}) => {
  return slowDown({
    windowMs: options.windowMs || 15 * 60 * 1000,
    delayAfter: options.delayAfter || 5,
    delayMs: (hits) => hits * 100, // Add 100ms delay for each request after delayAfter
    maxDelayMs: options.maxDelayMs || 2000,
    ...options,
  });
};

module.exports = {
  createRateLimiter,
  apiLimiter,
  authLimiter,
  uploadLimiter,
  imageLimiter,
  createSlowDown,
};
