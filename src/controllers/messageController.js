const { Conversation, Message, User } = require('../models');
const { asyncHandler, createError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const MESSAGES_PER_PAGE = 30;

// ── Helpers ───────────────────────────────────────────────────────────────────

const formatMessage = (msg, myId) => ({
  id: msg._id,
  text: msg.text,
  emoji: msg.emoji || '',
  // When senderId is populated it becomes a Mongoose document; use ._id to get the ObjectId
  isMine: (msg.senderId?._id ?? msg.senderId)?.toString() === myId?.toString(),
  sender: msg.senderId && typeof msg.senderId === 'object'
    ? {
        id: msg.senderId._id,
        username: msg.senderId.username,
        displayName: msg.senderId.displayName,
        profilePicture: msg.senderId.profilePicture || '',
      }
    : null,
  createdAt: msg.createdAt,
  isDeleted: msg.isDeleted,
});

const formatConversation = (conv, myId) => {
  const other = conv.participants.find((p) => p._id?.toString() !== myId?.toString());
  const unread = conv.unreadCount instanceof Map
    ? (conv.unreadCount.get(myId?.toString()) || 0)
    : 0;
  return {
    id: conv._id,
    other: other
      ? {
          id: other._id,
          username: other.username,
          displayName: other.displayName,
          profilePicture: other.profilePicture || '',
        }
      : null,
    lastMessage: conv.lastMessage,
    lastMessageAt: conv.lastMessageAt,
    unreadCount: unread,
  };
};

// ── Controllers ───────────────────────────────────────────────────────────────

/**
 * GET /api/messages
 * Get all conversations for the current user, sorted by latest message
 */
const getConversations = asyncHandler(async (req, res) => {
  const convs = await Conversation.find({ participants: req.user.id })
    .sort({ lastMessageAt: -1 })
    .populate('participants', 'username displayName profilePicture');

  res.status(200).json({
    success: true,
    data: { conversations: convs.map((c) => formatConversation(c, req.user.id)) },
  });
});

/**
 * GET /api/messages/:conversationId?page=1
 * Get paginated messages in a conversation (oldest first, page back for history)
 */
const getMessages = asyncHandler(async (req, res) => {
  const conv = await Conversation.findById(req.params.conversationId);
  if (!conv) throw createError.notFound('Conversation not found');
  if (!conv.participants.map(String).includes(req.user.id.toString())) {
    throw createError.forbidden('Not a participant');
  }

  const page = Math.max(1, parseInt(req.query.page) || 1);
  const skip = (page - 1) * MESSAGES_PER_PAGE;

  const [messages, total] = await Promise.all([
    Message.find({ conversationId: conv._id, isDeleted: false })
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(MESSAGES_PER_PAGE)
      .populate('senderId', 'username displayName profilePicture'),
    Message.countDocuments({ conversationId: conv._id, isDeleted: false }),
  ]);

  // Mark as read — reset my unread count
  conv.unreadCount.set(req.user.id.toString(), 0);
  await conv.save();

  res.status(200).json({
    success: true,
    data: {
      messages: messages.map((m) => formatMessage(m, req.user.id)),
      total,
      pages: Math.ceil(total / MESSAGES_PER_PAGE),
      hasMore: page * MESSAGES_PER_PAGE < total,
    },
  });
});

/**
 * POST /api/messages
 * Send a message — finds or creates the conversation with the recipient
 * body: { recipientUsername, text, emoji }
 */
const sendMessage = asyncHandler(async (req, res) => {
  const { recipientUsername, text, emoji } = req.body;
  if (!recipientUsername) throw createError.badRequest('recipientUsername is required');
  if (!text?.trim() && !emoji?.trim()) throw createError.badRequest('Message must have text or emoji');

  const recipient = await User.findByUsername(recipientUsername);
  if (!recipient) throw createError.notFound('User not found');
  if (recipient._id.toString() === req.user.id.toString()) {
    throw createError.badRequest('Cannot message yourself');
  }

  const conv = await Conversation.findOrCreate(req.user.id, recipient._id);

  const message = await Message.create({
    conversationId: conv._id,
    senderId: req.user.id,
    text: text?.trim() || '',
    emoji: emoji?.trim() || '',
  });

  // Update conversation last message + increment recipient unread count
  const recipientKey = recipient._id.toString();
  const currentUnread = conv.unreadCount.get(recipientKey) || 0;
  conv.unreadCount.set(recipientKey, currentUnread + 1);
  conv.lastMessage = { text: text?.trim() || emoji || '', senderId: req.user.id, createdAt: message.createdAt };
  conv.lastMessageAt = message.createdAt;
  await conv.save();

  await message.populate('senderId', 'username displayName profilePicture');

  logger.info(`Message sent from ${req.user.id} to ${recipient._id}`);

  res.status(201).json({
    success: true,
    data: {
      message: formatMessage(message, req.user.id),
      conversationId: conv._id,
    },
  });
});

/**
 * DELETE /api/messages/:messageId
 * Soft-delete own message
 */
const deleteMessage = asyncHandler(async (req, res) => {
  const msg = await Message.findById(req.params.messageId);
  if (!msg) throw createError.notFound('Message not found');
  if (msg.senderId.toString() !== req.user.id.toString()) throw createError.forbidden('Not your message');

  msg.isDeleted = true;
  msg.text = '';
  msg.emoji = '';
  await msg.save();

  res.status(200).json({ success: true, message: 'Message deleted' });
});

/**
 * PUT /api/messages/:conversationId/read
 * Mark all messages in a conversation as read
 */
const markAsRead = asyncHandler(async (req, res) => {
  const conv = await Conversation.findById(req.params.conversationId);
  if (!conv) throw createError.notFound('Conversation not found');
  if (!conv.participants.map(String).includes(req.user.id.toString())) {
    throw createError.forbidden('Not a participant');
  }

  conv.unreadCount.set(req.user.id.toString(), 0);
  await conv.save();

  res.status(200).json({ success: true });
});

module.exports = { getConversations, getMessages, sendMessage, deleteMessage, markAsRead };
