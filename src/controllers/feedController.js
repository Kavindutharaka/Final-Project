const { Post, Comment, Image, User } = require('../models');
const { asyncHandler, createError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Format a post document into the API response shape.
 * Attaches the requesting user's own reaction if authenticated.
 */
const formatPost = (post, userId = null) => {
  const obj = post.toJSON();
  return {
    id: obj.publicId,
    _id: obj._id,
    caption: obj.caption,
    imageUrl: `/api/image/${obj.imagePublicId}?type=anime`,
    reactionCount: obj.reactionCount,
    commentCount: obj.commentCount,
    reactionSummary: obj.reactionSummary,
    userReaction: post.getUserReaction(userId),
    user: obj.user || null,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
};

// ─── Controllers ─────────────────────────────────────────────────────────────

/**
 * Create a post (share an anime image to AniVerse)
 * POST /api/feed
 */
const createPost = asyncHandler(async (req, res) => {
  const { imageId, caption } = req.body;

  if (!imageId) throw createError.badRequest('imageId is required');

  // Verify image belongs to this user and is completed
  const image = await Image.findOne({
    publicId: imageId,
    userId: req.user.id,
    isDeleted: false,
    status: 'completed',
  });

  if (!image) throw createError.notFound('Image not found or not yet processed');
  if (image.isShared) throw createError.conflict('This image has already been shared');

  const post = await Post.create({
    userId: req.user.id,
    imageId: image._id,
    imagePublicId: image.publicId,
    caption: caption || '',
  });

  // Mark image as shared so the share button disables
  image.isShared = true;
  await image.save();

  logger.info(`Post created by user ${req.user.id}, postId ${post.publicId}`);

  res.status(201).json({
    success: true,
    message: 'Shared to AniVerse successfully',
    data: { post: formatPost(post, req.user.id) },
  });
});

/**
 * Get public feed
 * GET /api/feed?page=1&limit=10&sort=newest|popular
 */
const getFeed = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(20, Math.max(1, parseInt(req.query.limit) || 10));
  const sort = req.query.sort === 'popular' ? { reactionCount: -1, createdAt: -1 } : { createdAt: -1 };
  const skip = (page - 1) * limit;

  const [posts, total] = await Promise.all([
    Post.find({ isDeleted: false })
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('userId', 'username displayName firstName lastName profilePicture'),
    Post.countDocuments({ isDeleted: false }),
  ]);

  const userId = req.user?.id || null;

  const formatted = posts.map((post) => {
    const obj = formatPost(post, userId);
    obj.user = post.userId
      ? {
          id: post.userId._id,
          username: post.userId.username,
          displayName: post.userId.displayName || post.userId.firstName || 'User',
          profilePicture: post.userId.profilePicture || '',
        }
      : null;
    return obj;
  });

  res.status(200).json({
    success: true,
    data: {
      posts: formatted,
      total,
      pages: Math.ceil(total / limit),
      pagination: { page, limit, totalPages: Math.ceil(total / limit), total, hasNext: page * limit < total, hasPrev: page > 1 },
    },
  });
});

/**
 * Delete own post (soft delete)
 * DELETE /api/feed/:id
 */
const deletePost = asyncHandler(async (req, res) => {
  const post = await Post.findOne({ publicId: req.params.id, isDeleted: false });
  if (!post) throw createError.notFound('Post not found');
  if (post.userId.toString() !== req.user.id.toString()) throw createError.forbidden('Not your post');

  post.isDeleted = true;
  await post.save();

  // Allow image to be re-shared after deletion
  await Image.findByIdAndUpdate(post.imageId, { isShared: false });

  logger.info(`Post ${post.publicId} deleted by user ${req.user.id}`);

  res.status(200).json({ success: true, message: 'Post deleted' });
});

/**
 * Add / change / remove a reaction
 * POST /api/feed/:id/react   body: { type: 'like'|'love'|'haha'|'wow'|'sad'|'angry'|null }
 */
const reactToPost = asyncHandler(async (req, res) => {
  const { type } = req.body; // null = remove reaction
  const validTypes = ['like', 'love', 'haha', 'wow', 'sad', 'angry', null];
  if (!validTypes.includes(type)) throw createError.badRequest('Invalid reaction type');

  const post = await Post.findOne({ publicId: req.params.id, isDeleted: false });
  if (!post) throw createError.notFound('Post not found');

  await post.setReaction(req.user.id, type);

  res.status(200).json({
    success: true,
    data: {
      reactionCount: post.reactionCount,
      reactionSummary: post.reactionSummary,
      userReaction: type,
    },
  });
});

/**
 * Get paginated comments for a post
 * GET /api/feed/:id/comments?page=1&limit=5
 */
const getComments = asyncHandler(async (req, res) => {
  const post = await Post.findOne({ publicId: req.params.id, isDeleted: false });
  if (!post) throw createError.notFound('Post not found');

  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(20, Math.max(1, parseInt(req.query.limit) || 5));
  const skip = (page - 1) * limit;

  const [comments, total] = await Promise.all([
    Comment.find({ postId: post._id, isDeleted: false })
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'username displayName firstName lastName profilePicture'),
    Comment.countDocuments({ postId: post._id, isDeleted: false }),
  ]);

  const formatted = comments.map((c) => ({
    id: c._id,
    text: c.text,
    createdAt: c.createdAt,
    isOwn: req.user ? c.userId._id.toString() === req.user.id.toString() : false,
    user: c.userId
      ? {
          id: c.userId._id,
          username: c.userId.username,
          displayName: c.userId.displayName || c.userId.firstName || 'User',
          profilePicture: c.userId.profilePicture || '',
        }
      : null,
  }));

  res.status(200).json({
    success: true,
    data: {
      comments: formatted,
      total,
      pages: Math.ceil(total / limit),
      hasMore: page * limit < total,
    },
  });
});

/**
 * Add a comment
 * POST /api/feed/:id/comments   body: { text }
 */
const addComment = asyncHandler(async (req, res) => {
  const { text } = req.body;
  if (!text || !text.trim()) throw createError.badRequest('Comment text is required');
  if (text.trim().length > 500) throw createError.badRequest('Comment cannot exceed 500 characters');

  const post = await Post.findOne({ publicId: req.params.id, isDeleted: false });
  if (!post) throw createError.notFound('Post not found');

  const comment = await Comment.create({
    postId: post._id,
    userId: req.user.id,
    text: text.trim(),
  });

  // Increment cached comment count
  post.commentCount += 1;
  await post.save();

  // Populate user for response
  await comment.populate('userId', 'username displayName firstName lastName profilePicture');

  res.status(201).json({
    success: true,
    data: {
      comment: {
        id: comment._id,
        text: comment.text,
        createdAt: comment.createdAt,
        isOwn: true,
        user: {
          id: comment.userId._id,
          username: comment.userId.username,
          displayName: comment.userId.displayName || comment.userId.firstName || 'User',
          profilePicture: comment.userId.profilePicture || '',
        },
      },
      commentCount: post.commentCount,
    },
  });
});

/**
 * Delete own comment
 * DELETE /api/feed/:id/comments/:commentId
 */
const deleteComment = asyncHandler(async (req, res) => {
  const post = await Post.findOne({ publicId: req.params.id, isDeleted: false });
  if (!post) throw createError.notFound('Post not found');

  const comment = await Comment.findOne({ _id: req.params.commentId, postId: post._id, isDeleted: false });
  if (!comment) throw createError.notFound('Comment not found');
  if (comment.userId.toString() !== req.user.id.toString()) throw createError.forbidden('Not your comment');

  comment.isDeleted = true;
  await comment.save();

  // Decrement cached count (floor at 0)
  post.commentCount = Math.max(0, post.commentCount - 1);
  await post.save();

  res.status(200).json({ success: true, message: 'Comment deleted', data: { commentCount: post.commentCount } });
});

module.exports = { createPost, getFeed, deletePost, reactToPost, getComments, addComment, deleteComment };
