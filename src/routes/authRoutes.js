const express = require('express');
const router = express.Router();
const { authController } = require('../controllers');
const { authenticate, authLimiter } = require('../middleware');
const { validationRules, withValidation } = require('../middleware/validation');

/**
 * @route   GET /api/auth/google
 * @desc    Initiate Google OAuth login
 * @access  Public
 */
router.get('/google', authController.googleAuth);

/**
 * @route   GET /api/auth/google/callback
 * @desc    Google OAuth callback
 * @access  Public
 */
router.get('/google/callback', authController.googleCallback);

/**
 * @route   POST /api/auth/google
 * @desc    Handle Google OAuth token from frontend
 * @access  Public
 */
router.post('/google', authLimiter, authController.googleTokenAuth);

/**
 * @route   POST /api/auth/register
 * @desc    Register new user (local auth)
 * @access  Public
 */
router.post(
  '/register',
  authLimiter,
  withValidation(validationRules.userRegistration),
  authController.register
);

/**
 * @route   POST /api/auth/login
 * @desc    Login user (local auth)
 * @access  Public
 */
router.post(
  '/login',
  authLimiter,
  withValidation(validationRules.userLogin),
  authController.login
);

/**
 * @route   GET /api/auth/me
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/me', authenticate, authController.getMe);

/**
 * @route   PUT /api/auth/me
 * @desc    Update user profile
 * @access  Private
 */
router.put('/me', authenticate, authController.updateMe);

/**
 * @route   POST /api/auth/refresh
 * @desc    Refresh JWT token
 * @access  Private
 */
router.post('/refresh', authenticate, authController.refreshToken);

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user
 * @access  Private
 */
router.post('/logout', authenticate, authController.logout);

module.exports = router;
