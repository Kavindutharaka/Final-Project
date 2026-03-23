const Image = require('../models/Image');
const User = require('../models/User');
const { asyncHandler, createError } = require('../middleware/errorHandler');
const { gridfsService } = require('../services');
const logger = require('../utils/logger');

/**
 * Get user's image library
 * GET /api/library
 */
const getLibrary = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const {
    page = 1,
    limit = 20,
    status,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    search,
  } = req.query;

  const pageNum = parseInt(page, 10);
  const limitNum = Math.min(parseInt(limit, 10), 50);
  const skip = (pageNum - 1) * limitNum;

  // Build query
  const query = {
    userId,
    isDeleted: false,
  };

  if (status) {
    query.status = status;
  }

  if (search) {
    query.$or = [
      { 'metadata.title': { $regex: search, $options: 'i' } },
      { 'metadata.description': { $regex: search, $options: 'i' } },
      { 'metadata.tags': { $in: [new RegExp(search, 'i')] } },
    ];
  }

  // Build sort
  const sort = {};
  sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

  // Execute query
  const [images, total] = await Promise.all([
    Image.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .select('-encryption.iv -__v'),
    Image.countDocuments(query),
  ]);

  // Build base URL for serving images — image endpoint is public (no auth required)
  const apiBase = `${req.protocol}://${req.get('host')}/api`;

  // Format response
  const formattedImages = images.map((image) => ({
    id: image.publicId,
    status: image.status,
    processingTime: image.processingTime,
    originalUrl: `${apiBase}/image/${image.publicId}?type=original`,
    animeUrl: `${apiBase}/image/${image.publicId}?type=anime`,
    thumbnailUrl: `${apiBase}/image/${image.publicId}?type=thumbnail`,
    originalFilename: image.metadata?.originalFilename || image.originalImage?.filename || 'image.jpg',
    originalImage: {
      width: image.originalImage.width,
      height: image.originalImage.height,
      size: image.originalImage.size,
    },
    animeImage: image.animeImage ? {
      width: image.animeImage.width,
      height: image.animeImage.height,
      size: image.animeImage.size,
    } : null,
    hasThumbnail: !!image.thumbnail?.fileId,
    metadata: image.metadata,
    conversionSettings: image.conversionSettings,
    isPublic: image.isPublic,
    isShared: image.isShared || false,
    createdAt: image.createdAt,
    updatedAt: image.updatedAt,
  }));

  const totalPages = Math.ceil(total / limitNum);

  res.status(200).json({
    success: true,
    data: {
      images: formattedImages,
      // Also expose flat fields so frontend destructuring works with either shape
      total,
      pages: totalPages,
      pagination: {
        currentPage: pageNum,
        totalPages,
        totalItems: total,
        itemsPerPage: limitNum,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1,
      },
    },
  });
});

/**
 * Get library statistics
 * GET /api/library/stats
 */
const getLibraryStats = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const [stats, user] = await Promise.all([
    Image.aggregate([
      { $match: { userId: req.user._id, isDeleted: false } },
      {
        $group: {
          _id: null,
          totalImages: { $sum: 1 },
          completedImages: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
          pendingImages: {
            $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
          },
          processingImages: {
            $sum: { $cond: [{ $eq: ['$status', 'processing'] }, 1, 0] },
          },
          failedImages: {
            $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] },
          },
          totalProcessingTime: { $sum: '$processingTime' },
          avgProcessingTime: { $avg: '$processingTime' },
        },
      },
    ]),
    User.findById(userId).select('storageUsed imageCount'),
  ]);

  const aggregatedStats = stats[0] || {
    totalImages: 0,
    completedImages: 0,
    pendingImages: 0,
    processingImages: 0,
    failedImages: 0,
    totalProcessingTime: 0,
    avgProcessingTime: 0,
  };

  res.status(200).json({
    success: true,
    data: {
      stats: {
        totalImages: aggregatedStats.totalImages,
        completedImages: aggregatedStats.completedImages,
        pendingImages: aggregatedStats.pendingImages,
        processingImages: aggregatedStats.processingImages,
        failedImages: aggregatedStats.failedImages,
        avgProcessingTime: Math.round(aggregatedStats.avgProcessingTime || 0),
        storageUsed: user?.storageUsed || 0,
        storageLimit: 100 * 1024 * 1024, // 100MB default
      },
    },
  });
});

/**
 * Get recently processed images
 * GET /api/library/recent
 */
const getRecentImages = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { limit = 10 } = req.query;

  const images = await Image.find({
    userId,
    isDeleted: false,
    status: 'completed',
  })
    .sort({ createdAt: -1 })
    .limit(Math.min(parseInt(limit, 10), 20))
    .select('publicId metadata.title thumbnail createdAt');

  const formattedImages = images.map((image) => ({
    id: image.publicId,
    title: image.metadata.title,
    hasThumbnail: !!image.thumbnail?.fileId,
    createdAt: image.createdAt,
  }));

  res.status(200).json({
    success: true,
    data: { images: formattedImages },
  });
});

/**
 * Bulk delete images
 * DELETE /api/library/bulk
 */
const bulkDeleteImages = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { imageIds, permanent = false } = req.body;

  if (!Array.isArray(imageIds) || imageIds.length === 0) {
    throw createError.badRequest('Image IDs array is required');
  }

  if (imageIds.length > 50) {
    throw createError.badRequest('Cannot delete more than 50 images at once');
  }

  // Find all images belonging to user
  const images = await Image.find({
    publicId: { $in: imageIds },
    userId,
    isDeleted: false,
  });

  if (images.length === 0) {
    throw createError.notFound('No images found');
  }

  let deletedCount = 0;
  let totalSizeFreed = 0;

  for (const image of images) {
    try {
      if (permanent) {
        // Delete files from GridFS
        const fileIds = [
          image.originalImage?.fileId,
          image.animeImage?.fileId,
          image.thumbnail?.fileId,
        ].filter(Boolean);

        await gridfsService.deleteMultipleFiles(fileIds);
        totalSizeFreed += image.totalSize;

        // Delete image record
        await Image.findByIdAndDelete(image._id);
      } else {
        // Soft delete
        await image.softDelete();
      }
      deletedCount++;
    } catch (error) {
      logger.error(`Error deleting image ${image.publicId}:`, error);
    }
  }

  // Update user storage if permanent delete
  if (permanent && totalSizeFreed > 0) {
    const user = await User.findById(userId);
    user.storageUsed = Math.max(0, user.storageUsed - totalSizeFreed);
    user.imageCount = Math.max(0, user.imageCount - deletedCount);
    await user.save();
  }

  logger.info(`Bulk delete: ${deletedCount} images deleted for user ${userId}`);

  res.status(200).json({
    success: true,
    message: `${deletedCount} images deleted`,
    data: {
      deletedCount,
      requestedCount: imageIds.length,
    },
  });
});

/**
 * Export library metadata
 * GET /api/library/export
 */
const exportLibrary = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const images = await Image.find({
    userId,
    isDeleted: false,
  }).select('-encryption -__v');

  const exportData = {
    exportedAt: new Date().toISOString(),
    totalImages: images.length,
    images: images.map((image) => ({
      id: image.publicId,
      status: image.status,
      metadata: image.metadata,
      conversionSettings: image.conversionSettings,
      dimensions: {
        original: {
          width: image.originalImage.width,
          height: image.originalImage.height,
        },
        anime: image.animeImage ? {
          width: image.animeImage.width,
          height: image.animeImage.height,
        } : null,
      },
      processingTime: image.processingTime,
      createdAt: image.createdAt,
      updatedAt: image.updatedAt,
    })),
  };

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename=library-export-${Date.now()}.json`);

  res.status(200).json(exportData);
});

/**
 * Search images in library
 * GET /api/library/search
 */
const searchLibrary = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { q, tags, status, dateFrom, dateTo, limit = 20, page = 1 } = req.query;

  const query = {
    userId,
    isDeleted: false,
  };

  // Text search
  if (q) {
    query.$or = [
      { 'metadata.title': { $regex: q, $options: 'i' } },
      { 'metadata.description': { $regex: q, $options: 'i' } },
    ];
  }

  // Tag filter
  if (tags) {
    const tagArray = tags.split(',').map((t) => t.trim());
    query['metadata.tags'] = { $in: tagArray };
  }

  // Status filter
  if (status) {
    query.status = status;
  }

  // Date range filter
  if (dateFrom || dateTo) {
    query.createdAt = {};
    if (dateFrom) query.createdAt.$gte = new Date(dateFrom);
    if (dateTo) query.createdAt.$lte = new Date(dateTo);
  }

  const limitNum = Math.min(parseInt(limit, 10), 50);
  const skip = (parseInt(page, 10) - 1) * limitNum;

  const [images, total] = await Promise.all([
    Image.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .select('publicId status metadata thumbnail createdAt'),
    Image.countDocuments(query),
  ]);

  const formattedImages = images.map((image) => ({
    id: image.publicId,
    status: image.status,
    title: image.metadata.title,
    description: image.metadata.description,
    tags: image.metadata.tags,
    hasThumbnail: !!image.thumbnail?.fileId,
    createdAt: image.createdAt,
  }));

  res.status(200).json({
    success: true,
    data: {
      images: formattedImages,
      pagination: {
        currentPage: parseInt(page, 10),
        totalPages: Math.ceil(total / limitNum),
        totalItems: total,
        itemsPerPage: limitNum,
      },
    },
  });
});

module.exports = {
  getLibrary,
  getLibraryStats,
  getRecentImages,
  bulkDeleteImages,
  exportLibrary,
  searchLibrary,
};
