const express = require('express');
const router = express.Router();
const messageController = require('../controllers/messageController');
const { authenticate } = require('../middleware');
const { createRateLimiter } = require('../middleware/rateLimiter');
const { body } = require('../middleware/validation');

const messageLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: { success: false, error: 'Too Many Requests', message: 'Slow down your messages.' },
});

/**
 * GET /api/messages — get all conversations
 */
router.get('/', authenticate, messageController.getConversations);

/**
 * POST /api/messages — send a message (creates conversation if needed)
 * body: { recipientUsername, text?, emoji? }
 */
router.post(
  '/',
  authenticate,
  messageLimiter,
  [
    body('recipientUsername').trim().notEmpty().withMessage('recipientUsername is required'),
    body('text').optional().trim().isLength({ max: 1000 }).withMessage('Message too long'),
    body('emoji').optional().trim().isLength({ max: 10 }).withMessage('Invalid emoji'),
  ],
  messageController.sendMessage
);

/**
 * GET /api/messages/:conversationId — get messages in a conversation
 */
router.get('/:conversationId', authenticate, messageController.getMessages);

/**
 * PUT /api/messages/:conversationId/read — mark conversation as read
 */
router.put('/:conversationId/read', authenticate, messageController.markAsRead);

/**
 * DELETE /api/messages/:messageId — delete own message
 */
router.delete('/:messageId', authenticate, messageController.deleteMessage);

module.exports = router;
