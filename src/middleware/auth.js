const passport = require('passport');
const jwt = require('jsonwebtoken');
const config = require('../config');
const logger = require('../utils/logger');

/**
 * JWT Authentication Middleware
 * Protects routes requiring authentication
 */
const authenticate = (req, res, next) => {
  passport.authenticate('jwt', { session: false }, (err, user, info) => {
    if (err) {
      logger.error('Authentication error:', err);
      return res.status(500).json({
        success: false,
        error: 'Authentication error',
        message: 'An error occurred during authentication',
      });
    }

    if (!user) {
      const message = info?.message || 'Authentication required';
      logger.warn(`Unauthorized access attempt: ${message}`, {
        ip: req.ip,
        path: req.path,
      });
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message,
      });
    }

    req.user = user;
    next();
  })(req, res, next);
};

/**
 * Optional authentication - attaches user if token present, continues without if not
 */
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  passport.authenticate('jwt', { session: false }, (err, user) => {
    if (!err && user) {
      req.user = user;
    }
    next();
  })(req, res, next);
};

/**
 * Role-based authorization middleware
 * @param  {...string} roles - Allowed roles
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Authentication required',
      });
    }

    if (!roles.includes(req.user.role)) {
      logger.warn(`Forbidden access attempt by user ${req.user.id} to ${req.path}`);
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: 'You do not have permission to access this resource',
      });
    }

    next();
  };
};

/**
 * Generate JWT token for user
 * @param {Object} user - User object
 * @returns {string} JWT token
 */
const generateToken = (user) => {
  const payload = {
    id: user._id || user.id,
    email: user.email,
    role: user.role,
  };

  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
};

/**
 * Verify JWT token
 * @param {string} token - JWT token
 * @returns {Object|null} Decoded token or null if invalid
 */
const verifyToken = (token) => {
  try {
    return jwt.verify(token, config.jwtSecret);
  } catch (error) {
    logger.warn('Invalid token verification attempt:', error.message);
    return null;
  }
};

/**
 * Extract token from request
 * @param {Object} req - Express request object
 * @returns {string|null} Token or null
 */
const extractToken = (req) => {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  // Also check query parameter (for image serving)
  if (req.query.token) {
    return req.query.token;
  }

  return null;
};

/**
 * Middleware to check if user owns the resource
 * @param {Function} getResourceUserId - Function to extract user ID from resource
 */
const checkOwnership = (getResourceUserId) => {
  return async (req, res, next) => {
    try {
      const resourceUserId = await getResourceUserId(req);

      if (!resourceUserId) {
        return res.status(404).json({
          success: false,
          error: 'Not Found',
          message: 'Resource not found',
        });
      }

      const userId = req.user._id || req.user.id;

      if (resourceUserId.toString() !== userId.toString()) {
        logger.warn(`Ownership check failed: User ${userId} tried to access resource owned by ${resourceUserId}`);
        return res.status(403).json({
          success: false,
          error: 'Forbidden',
          message: 'You do not have access to this resource',
        });
      }

      next();
    } catch (error) {
      logger.error('Ownership check error:', error);
      return res.status(500).json({
        success: false,
        error: 'Server Error',
        message: 'Error checking resource ownership',
      });
    }
  };
};

module.exports = {
  authenticate,
  optionalAuth,
  authorize,
  generateToken,
  verifyToken,
  extractToken,
  checkOwnership,
};
