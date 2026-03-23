const express = require('express');
const router = express.Router();
const profileController = require('../controllers/profileController');
const { authenticate, optionalAuth } = require('../middleware');
const { handleUpload, uploadSingle } = require('../middleware/upload');
const { createRateLimiter } = require('../middleware/rateLimiter');
const { body, param } = require('../middleware/validation');

const profileUpdateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, error: 'Too Many Requests', message: 'Too many profile updates.' },
});

const imageUploadLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { success: false, error: 'Too Many Requests', message: 'Image upload limit reached.' },
});

/**
 * GET /api/profile/check-username/:username — check availability (auth optional)
 */
router.get('/check-username/:username', optionalAuth, profileController.checkUsername);

/**
 * GET /api/profile/image/:fileId — serve profile/cover images publicly
 */
router.get('/image/:fileId', profileController.serveProfileImage);

/**
 * GET /api/profile/:username — public profile info + stats
 */
router.get('/:username', optionalAuth, profileController.getPublicProfile);

/**
 * GET /api/profile/:username/posts — paginated posts for TikTok grid
 */
router.get('/:username/posts', optionalAuth, profileController.getProfilePosts);

/**
 * PUT /api/profile — update own username / displayName / bio
 */
router.put(
  '/',
  authenticate,
  profileUpdateLimiter,
  [
    body('username').optional().trim().isLength({ min: 3, max: 30 }).withMessage('Username must be 3–30 characters')
      .matches(/^[a-z0-9_]+$/i).withMessage('Username can only contain letters, numbers and underscores'),
    body('displayName').optional().trim().isLength({ max: 100 }).withMessage('Display name too long'),
    body('bio').optional().trim().isLength({ max: 200 }).withMessage('Bio cannot exceed 200 characters'),
  ],
  profileController.updateProfile
);

/**
 * POST /api/profile/picture — upload profile picture
 */
router.post(
  '/picture',
  authenticate,
  imageUploadLimiter,
  handleUpload(uploadSingle),
  profileController.uploadProfilePicture
);

/**
 * POST /api/profile/cover — upload cover image
 */
router.post(
  '/cover',
  authenticate,
  imageUploadLimiter,
  handleUpload(uploadSingle),
  profileController.uploadCoverImage
);

module.exports = router;
