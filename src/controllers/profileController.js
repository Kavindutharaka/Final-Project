const { User, Post } = require('../models');
const { asyncHandler, createError } = require('../middleware/errorHandler');
const { gridfsService } = require('../services');
const logger = require('../utils/logger');

// ── Helpers ───────────────────────────────────────────────────────────────────

const formatUser = (user) => ({
  id: user._id,
  username: user.username,
  displayName: user.displayName,
  bio: user.bio || '',
  profilePicture: user.profilePicture || '',
  coverImage: user.coverImage || '',
  imageCount: user.imageCount || 0,
  createdAt: user.createdAt,
});

// ── Controllers ───────────────────────────────────────────────────────────────

/**
 * GET /api/profile/:username
 * Public profile — stats + user info
 */
const getPublicProfile = asyncHandler(async (req, res) => {
  const user = await User.findByUsername(req.params.username);
  if (!user || !user.isActive) throw createError.notFound('User not found');

  // Aggregate stats from posts
  const [postCount, likeAgg] = await Promise.all([
    Post.countDocuments({ userId: user._id, isDeleted: false }),
    Post.aggregate([
      { $match: { userId: user._id, isDeleted: false } },
      { $group: { _id: null, totalLikes: { $sum: '$reactionCount' } } },
    ]),
  ]);

  res.status(200).json({
    success: true,
    data: {
      user: formatUser(user),
      stats: {
        posts: postCount,
        totalLikes: likeAgg[0]?.totalLikes || 0,
      },
    },
  });
});

/**
 * GET /api/profile/:username/posts
 * Paginated posts for a public profile (TikTok grid)
 */
const getProfilePosts = asyncHandler(async (req, res) => {
  const user = await User.findByUsername(req.params.username);
  if (!user || !user.isActive) throw createError.notFound('User not found');

  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(30, Math.max(1, parseInt(req.query.limit) || 12));
  const skip = (page - 1) * limit;

  const [posts, total] = await Promise.all([
    Post.find({ userId: user._id, isDeleted: false })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'username displayName profilePicture'),
    Post.countDocuments({ userId: user._id, isDeleted: false }),
  ]);

  const viewerId = req.user?.id || null;

  const formatted = posts.map((post) => ({
    id: post.publicId,
    caption: post.caption,
    imageUrl: `/api/image/${post.imagePublicId}?type=anime`,
    thumbnailUrl: `/api/image/${post.imagePublicId}?type=thumbnail`,
    reactionCount: post.reactionCount,
    commentCount: post.commentCount,
    reactionSummary: post.reactionSummary,
    userReaction: post.getUserReaction(viewerId),
    createdAt: post.createdAt,
    user: post.userId
      ? {
          id: post.userId._id,
          username: post.userId.username,
          displayName: post.userId.displayName,
          profilePicture: post.userId.profilePicture || '',
        }
      : null,
  }));

  res.status(200).json({
    success: true,
    data: {
      posts: formatted,
      total,
      pages: Math.ceil(total / limit),
      hasMore: page * limit < total,
    },
  });
});

/**
 * PUT /api/profile
 * Update own profile fields (username, displayName, bio)
 */
const updateProfile = asyncHandler(async (req, res) => {
  const { username, displayName, bio } = req.body;
  const user = await User.findById(req.user.id);
  if (!user) throw createError.notFound('User not found');

  if (username !== undefined) {
    const clean = username.trim().toLowerCase();
    if (clean.length < 3) throw createError.badRequest('Username must be at least 3 characters');
    if (clean.length > 30) throw createError.badRequest('Username cannot exceed 30 characters');
    if (!/^[a-z0-9_]+$/.test(clean)) throw createError.badRequest('Username can only contain letters, numbers and underscores');

    // Check uniqueness (exclude self)
    const existing = await User.findOne({ username: clean, _id: { $ne: user._id } });
    if (existing) throw createError.conflict('Username is already taken');
    user.username = clean;
  }

  if (displayName !== undefined) user.displayName = displayName.trim().slice(0, 100);
  if (bio !== undefined) user.bio = bio.trim().slice(0, 200);

  await user.save();
  logger.info(`Profile updated for user ${user._id}`);

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: { user: formatUser(user) },
  });
});

/**
 * POST /api/profile/picture
 * Upload profile picture (stored in GridFS, unencrypted, served publicly)
 */
const uploadProfilePicture = asyncHandler(async (req, res) => {
  if (!req.file) throw createError.badRequest('No file uploaded');

  const user = await User.findById(req.user.id);
  if (!user) throw createError.notFound('User not found');

  const result = await gridfsService.uploadFile(
    req.file.buffer,
    `profile_${user._id}_${Date.now()}.jpg`,
    { contentType: req.file.mimetype, encrypt: false, bucket: 'profiles' }
  );

  // Build public URL using the file ID
  const url = `/api/profile/image/${result.fileId}`;
  user.profilePicture = url;
  await user.save();

  res.status(200).json({
    success: true,
    data: { profilePicture: url },
  });
});

/**
 * POST /api/profile/cover
 * Upload cover image
 */
const uploadCoverImage = asyncHandler(async (req, res) => {
  if (!req.file) throw createError.badRequest('No file uploaded');

  const user = await User.findById(req.user.id);
  if (!user) throw createError.notFound('User not found');

  const result = await gridfsService.uploadFile(
    req.file.buffer,
    `cover_${user._id}_${Date.now()}.jpg`,
    { contentType: req.file.mimetype, encrypt: false, bucket: 'profiles' }
  );

  const url = `/api/profile/image/${result.fileId}`;
  user.coverImage = url;
  await user.save();

  res.status(200).json({
    success: true,
    data: { coverImage: url },
  });
});

/**
 * GET /api/profile/image/:fileId
 * Serve profile/cover image from GridFS (public, no auth)
 */
const serveProfileImage = asyncHandler(async (req, res) => {
  const { fileId } = req.params;
  const mongoose = require('mongoose');
  const { ObjectId } = mongoose.mongo;

  let id;
  try {
    id = new ObjectId(fileId);
  } catch {
    throw createError.badRequest('Invalid file ID');
  }

  const db = mongoose.connection.db;
  const fileInfo = await db.collection('profiles.files').findOne({ _id: id });
  if (!fileInfo) throw createError.notFound('Image not found');

  const chunkDocs = await db.collection('profiles.chunks').find({ files_id: id }).sort({ n: 1 }).toArray();
  const buffer = Buffer.concat(
    chunkDocs.map((c) => (Buffer.isBuffer(c.data) ? c.data : Buffer.from(c.data.buffer || c.data)))
  );

  res.set('Content-Type', fileInfo.contentType || 'image/jpeg');
  res.set('Cache-Control', 'public, max-age=86400');
  res.send(buffer);
});

/**
 * GET /api/profile/check-username/:username
 * Check if a username is available
 */
const checkUsername = asyncHandler(async (req, res) => {
  const username = req.params.username.toLowerCase().trim();
  if (username.length < 3 || username.length > 30 || !/^[a-z0-9_]+$/.test(username)) {
    return res.status(200).json({ success: true, data: { available: false, reason: 'Invalid format' } });
  }
  const existing = await User.findOne({
    username,
    _id: { $ne: req.user?.id },
  });
  res.status(200).json({ success: true, data: { available: !existing } });
});

module.exports = {
  getPublicProfile,
  getProfilePosts,
  updateProfile,
  uploadProfilePicture,
  uploadCoverImage,
  serveProfileImage,
  checkUsername,
};
