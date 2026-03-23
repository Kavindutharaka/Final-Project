const express = require('express');
const router = express.Router();
const feedController = require('../controllers/feedController');
const { authenticate, optionalAuth } = require('../middleware');
const { createRateLimiter } = require('../middleware/rateLimiter');
const { body, param, query, withValidation } = require('../middleware/validation');

// Rate limiters specific to feed actions
const postShareLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20,
  message: { success: false, error: 'Too Many Requests', message: 'Share limit reached. Please try again later.' },
});

const commentLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 60,
  message: { success: false, error: 'Too Many Requests', message: 'Comment limit reached. Please try again later.' },
});

const reactLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 60,
  message: { success: false, error: 'Too Many Requests', message: 'Too many reactions. Please slow down.' },
});

// Validation rules
const postIdParam = [param('id').trim().notEmpty().withMessage('Post ID is required').isUUID().withMessage('Invalid post ID format')];

const commentValidation = [
  body('text').trim().notEmpty().withMessage('Comment text is required').isLength({ max: 500 }).withMessage('Comment cannot exceed 500 characters'),
];

const captionValidation = [
  body('imageId').trim().notEmpty().withMessage('imageId is required'),
  body('caption').optional().trim().isLength({ max: 500 }).withMessage('Caption cannot exceed 500 characters'),
];

const reactionValidation = [
  body('type')
    .custom((val) => val === null || ['like', 'love', 'haha', 'wow', 'sad', 'angry'].includes(val))
    .withMessage('Invalid reaction type'),
];

/**
 * @route   POST /api/feed
 * @desc    Share an anime image to AniVerse
 * @access  Private
 */
router.post('/', authenticate, postShareLimiter, withValidation(captionValidation), feedController.createPost);

/**
 * @route   GET /api/feed
 * @desc    Get public AniVerse feed
 * @access  Public (auth optional — affects userReaction field)
 * @query   page, limit, sort (newest|popular)
 */
router.get('/', optionalAuth, feedController.getFeed);

/**
 * @route   DELETE /api/feed/:id
 * @desc    Delete own post
 * @access  Private (owner only)
 */
router.delete('/:id', authenticate, withValidation(postIdParam), feedController.deletePost);

/**
 * @route   POST /api/feed/:id/react
 * @desc    Add, change, or remove a reaction (type=null to remove)
 * @access  Private
 */
router.post('/:id/react', authenticate, reactLimiter, withValidation([...postIdParam, ...reactionValidation]), feedController.reactToPost);

/**
 * @route   GET /api/feed/:id/comments
 * @desc    Get paginated comments for a post
 * @access  Public (auth optional — affects isOwn field)
 * @query   page, limit
 */
router.get('/:id/comments', optionalAuth, withValidation(postIdParam), feedController.getComments);

/**
 * @route   POST /api/feed/:id/comments
 * @desc    Add a comment
 * @access  Private
 */
router.post('/:id/comments', authenticate, commentLimiter, withValidation([...postIdParam, ...commentValidation]), feedController.addComment);

/**
 * @route   DELETE /api/feed/:id/comments/:commentId
 * @desc    Delete own comment
 * @access  Private (owner only)
 */
router.delete('/:id/comments/:commentId', authenticate, withValidation(postIdParam), feedController.deleteComment);

module.exports = router;
