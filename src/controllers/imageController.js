const Image = require('../models/Image');
const User = require('../models/User');
const { asyncHandler, createError } = require('../middleware/errorHandler');
const { calculateChecksum } = require('../middleware/upload');
const { imageService, pythonService, gridfsService } = require('../services');
const logger = require('../utils/logger');

/**
 * Upload image and process to anime style
 * POST /api/upload
 */
const uploadImage = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const file = req.file;

  logger.info(`[DEBUG] STEP 1 — uploadImage called | userId=${userId} | file=${file ? `${file.originalname} ${file.size}B ${file.mimetype}` : 'MISSING'}`);

  if (!file) {
    throw createError.badRequest('No image file provided');
  }

  // Validate image
  logger.info('[DEBUG] STEP 2 — Validating image with sharp...');
  const validation = await imageService.validateImage(file.buffer);
  if (!validation.valid) {
    logger.warn(`[DEBUG] STEP 2 FAIL — validation errors: ${validation.errors}`);
    throw createError.badRequest(validation.errors[0]);
  }
  logger.info(`[DEBUG] STEP 2 OK — ${validation.metadata.width}x${validation.metadata.height} ${validation.metadata.format}`);

  // Check user storage limit
  logger.info('[DEBUG] STEP 3 — Checking user storage...');
  const user = await User.findById(userId);
  if (!user.canUpload(file.size * 2)) { // *2 to account for anime image
    throw createError.badRequest('Storage limit reached. Please delete some images to continue.');
  }
  logger.info('[DEBUG] STEP 3 OK — storage check passed');

  // Extract metadata from request
  const { title, description, tags, style } = req.body;

  // Calculate checksum for duplicate detection
  const checksum = calculateChecksum(file.buffer);

  // Generate unique filename
  const timestamp = Date.now();
  const originalFilename = `original_${userId}_${timestamp}.jpg`;
  const animeFilename = `anime_${userId}_${timestamp}.jpg`;
  const thumbFilename = `thumb_${userId}_${timestamp}.jpg`;

  // Create image record with pending status
  logger.info('[DEBUG] STEP 4 — Creating Image document in MongoDB...');
  const imageRecord = await Image.create({
    userId,
    originalImage: {
      fileId: null, // Will be set after upload
      filename: originalFilename,
      contentType: file.mimetype,
      size: file.size,
      width: validation.metadata.width,
      height: validation.metadata.height,
      checksum,
    },
    status: 'pending',
    metadata: {
      title: title || '',
      description: description || '',
      tags: tags || [],
      originalFilename: file.originalname,
    },
    conversionSettings: {
      style: style || 'default',
    },
  });
  logger.info(`[DEBUG] STEP 4 OK — Image doc created: ${imageRecord._id}`);

  try {
    // Mark as processing
    logger.info('[DEBUG] STEP 5 — Marking as processing...');
    await imageRecord.markAsProcessing();
    logger.info('[DEBUG] STEP 5 OK');

    // Process and optimize original image
    logger.info('[DEBUG] STEP 6 — Processing/resizing original image with sharp (max 1024x1024)...');
    const processedOriginal = await imageService.processImage(file.buffer, {
      maxWidth: 1024,
      maxHeight: 1024,
      quality: 90,
    });
    logger.info(`[DEBUG] STEP 6 OK — processedOriginal size: ${processedOriginal.length}B`);

    // Store original image in GridFS
    logger.info('[DEBUG] STEP 7 — Storing original image in GridFS (with encryption)...');
    const originalResult = await imageService.storeImage(processedOriginal, originalFilename, {
      contentType: 'image/jpeg',
      metadata: { userId, imageId: imageRecord._id, type: 'original' },
    });
    logger.info(`[DEBUG] STEP 7 OK — original GridFS fileId: ${originalResult.fileId}`);

    // Update image record with original file info
    logger.info('[DEBUG] STEP 8 — Saving original fileId to MongoDB...');
    imageRecord.originalImage.fileId = originalResult.fileId;
    imageRecord.originalImage.size = originalResult.originalSize;
    imageRecord.encryption.iv = originalResult.iv;
    await imageRecord.save();
    logger.info('[DEBUG] STEP 8 OK');

    // Optimize image for GAN processing
    logger.info('[DEBUG] STEP 9 — Optimizing image for GAN (resize to 512x512)...');
    const optimizedImage = await imageService.optimizeForProcessing(file.buffer);
    logger.info(`[DEBUG] STEP 9 OK — optimizedImage size: ${optimizedImage.length}B`);

    // Convert to base64 for Python service
    const base64Image = imageService.bufferToBase64(optimizedImage);
    logger.info(`[DEBUG] STEP 10 — base64 encoded, length: ${base64Image.length} chars`);

    const startTime = Date.now();

    // Call Python service for anime translation
    logger.info('[DEBUG] STEP 11 — Calling Python AnimeGAN service...');
    const translationResult = await pythonService.translateToAnime(base64Image, {
      style: imageRecord.conversionSettings.style,
    });

    const processingTime = Date.now() - startTime;
    logger.info(`[DEBUG] STEP 11 OK — Python returned in ${processingTime}ms | animeImage base64 length: ${translationResult.animeImage?.length}`);

    // Convert anime result back to buffer
    const animeBuffer = imageService.base64ToBuffer(translationResult.animeImage);
    logger.info(`[DEBUG] STEP 12 — animeBuffer size: ${animeBuffer.length}B`);

    // Store anime image in GridFS
    logger.info('[DEBUG] STEP 13 — Storing anime image in GridFS...');
    const animeResult = await imageService.storeImage(animeBuffer, animeFilename, {
      contentType: 'image/jpeg',
      metadata: { userId, imageId: imageRecord._id, type: 'anime' },
    });
    logger.info(`[DEBUG] STEP 13 OK — anime GridFS fileId: ${animeResult.fileId}`);

    // Generate and store thumbnail from anime image
    logger.info('[DEBUG] STEP 14 — Generating thumbnail...');
    const thumbnailBuffer = await imageService.generateThumbnail(animeBuffer);
    logger.info(`[DEBUG] STEP 14 OK — thumbnailBuffer size: ${thumbnailBuffer.length}B`);

    logger.info('[DEBUG] STEP 15 — Storing thumbnail in GridFS...');
    const thumbResult = await imageService.storeImage(thumbnailBuffer, thumbFilename, {
      contentType: 'image/jpeg',
      metadata: { userId, imageId: imageRecord._id, type: 'thumbnail' },
    });
    logger.info(`[DEBUG] STEP 15 OK — thumbnail GridFS fileId: ${thumbResult.fileId}`);

    // Get anime image metadata
    logger.info('[DEBUG] STEP 16 — Getting anime image metadata...');
    const animeMetadata = await imageService.getImageMetadata(animeBuffer);
    logger.info(`[DEBUG] STEP 16 OK — anime dimensions: ${animeMetadata.width}x${animeMetadata.height}`);

    // Update image record with completed status
    imageRecord.animeImage = {
      fileId: animeResult.fileId,
      filename: animeFilename,
      contentType: 'image/jpeg',
      size: animeResult.originalSize,
      width: animeMetadata.width,
      height: animeMetadata.height,
      iv: animeResult.iv,
    };

    imageRecord.thumbnail = {
      fileId: thumbResult.fileId,
      filename: thumbFilename,
      contentType: 'image/jpeg',
      size: thumbResult.originalSize,
      iv: thumbResult.iv,
    };

    imageRecord.status = 'completed';
    imageRecord.processingTime = processingTime;

    logger.info('[DEBUG] STEP 17 — Saving completed image record to MongoDB...');
    await imageRecord.save();
    logger.info('[DEBUG] STEP 17 OK');

    // Update user storage usage
    const totalSize = originalResult.originalSize + animeResult.originalSize + thumbResult.originalSize;
    logger.info(`[DEBUG] STEP 18 — Updating user storage usage: +${totalSize}B`);
    await user.updateStorageUsage(totalSize);
    logger.info('[DEBUG] STEP 18 OK');

    logger.info(`[DEBUG] PIPELINE COMPLETE — Image processed successfully: ${imageRecord.publicId} for user ${userId}`);

    res.status(201).json({
      success: true,
      message: 'Image uploaded and processed successfully',
      originalUrl: `/image/${imageRecord.publicId}?type=original`,
      animeUrl: `/image/${imageRecord.publicId}?type=anime`,
      originalFilename: file.originalname,
      data: {
        image: {
          id: imageRecord.publicId,
          status: imageRecord.status,
          processingTime: imageRecord.processingTime,
          originalImage: {
            width: imageRecord.originalImage.width,
            height: imageRecord.originalImage.height,
          },
          animeImage: {
            width: imageRecord.animeImage.width,
            height: imageRecord.animeImage.height,
          },
          metadata: imageRecord.metadata,
          createdAt: imageRecord.createdAt,
        },
      },
    });
  } catch (error) {
    // Mark as failed and clean up
    await imageRecord.markAsFailed(error.message);

    // Clean up any uploaded files
    if (imageRecord.originalImage?.fileId) {
      try {
        await gridfsService.deleteFile(imageRecord.originalImage.fileId);
      } catch (cleanupError) {
        logger.error('Error cleaning up original image:', cleanupError);
      }
    }

    logger.error(`Image processing failed: ${imageRecord.publicId}`, error);
    throw createError.internal(`Image processing failed: ${error.message}`);
  }
});

/**
 * Get single image by ID
 * GET /api/image/:id
 */
const getImage = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { type = 'anime' } = req.query;

  // Find image by public ID
  const image = await Image.findByPublicId(id);

  if (!image) {
    throw createError.notFound('Image not found');
  }

  // Check ownership only when a user is authenticated
  // (Image endpoint is public — UUID acts as access control for unauthenticated requests)
  if (req.user && !image.isPublic && image.userId.toString() !== req.user.id.toString()) {
    throw createError.forbidden('You do not have access to this image');
  }

  // Determine which image to serve
  let fileId;
  let iv;
  let contentType;

  if (type === 'original') {
    fileId = image.originalImage.fileId;
    iv = image.encryption.iv;
    contentType = image.originalImage.contentType;
  } else if (type === 'thumbnail') {
    fileId = image.thumbnail?.fileId;
    iv = image.thumbnail?.iv;
    contentType = image.thumbnail?.contentType || 'image/jpeg';
  } else {
    // Default to anime image
    fileId = image.animeImage?.fileId;
    iv = image.animeImage?.iv;
    contentType = image.animeImage?.contentType || 'image/jpeg';
  }

  if (!fileId) {
    throw createError.notFound(`${type} image not available`);
  }

  // Retrieve and decrypt image
  const imageBuffer = await imageService.retrieveImage(fileId, iv);

  // Set response headers
  res.set({
    'Content-Type': contentType,
    'Content-Length': imageBuffer.length,
    'Cache-Control': 'private, max-age=86400', // 24 hours
  });

  res.send(imageBuffer);
});

/**
 * Get image metadata
 * GET /api/image/:id/info
 */
const getImageInfo = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const image = await Image.findByPublicId(id);

  if (!image) {
    throw createError.notFound('Image not found');
  }

  // Check ownership
  if (!image.isPublic && image.userId.toString() !== req.user.id.toString()) {
    throw createError.forbidden('You do not have access to this image');
  }

  res.status(200).json({
    success: true,
    data: {
      image: {
        id: image.publicId,
        status: image.status,
        processingTime: image.processingTime,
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
        metadata: image.metadata,
        conversionSettings: image.conversionSettings,
        isPublic: image.isPublic,
        createdAt: image.createdAt,
        updatedAt: image.updatedAt,
      },
    },
  });
});

/**
 * Update image metadata
 * PUT /api/image/:id
 */
const updateImage = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { title, description, tags, isPublic } = req.body;

  const image = await Image.findByPublicId(id, req.user.id);

  if (!image) {
    throw createError.notFound('Image not found');
  }

  // Update metadata
  if (title !== undefined) image.metadata.title = title;
  if (description !== undefined) image.metadata.description = description;
  if (tags !== undefined) image.metadata.tags = tags;
  if (isPublic !== undefined) image.isPublic = isPublic;

  await image.save();

  logger.info(`Image updated: ${image.publicId}`);

  res.status(200).json({
    success: true,
    message: 'Image updated successfully',
    data: {
      image: {
        id: image.publicId,
        metadata: image.metadata,
        isPublic: image.isPublic,
        updatedAt: image.updatedAt,
      },
    },
  });
});

/**
 * Delete image
 * DELETE /api/image/:id
 */
const deleteImage = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { permanent = false } = req.query;

  const image = await Image.findByPublicId(id, req.user.id);

  if (!image) {
    throw createError.notFound('Image not found');
  }

  if (permanent === 'true') {
    // Permanently delete files from GridFS
    const fileIds = [
      image.originalImage?.fileId,
      image.animeImage?.fileId,
      image.thumbnail?.fileId,
    ].filter(Boolean);

    await gridfsService.deleteMultipleFiles(fileIds);

    // Update user storage
    const user = await User.findById(req.user.id);
    await user.updateStorageUsage(-image.totalSize);

    // Delete image record
    await Image.findByIdAndDelete(image._id);

    logger.info(`Image permanently deleted: ${id}`);
  } else {
    // Soft delete
    await image.softDelete();
    logger.info(`Image soft deleted: ${id}`);
  }

  res.status(200).json({
    success: true,
    message: permanent === 'true' ? 'Image permanently deleted' : 'Image deleted',
  });
});

/**
 * Retry failed image processing
 * POST /api/image/:id/retry
 */
const retryProcessing = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const image = await Image.findByPublicId(id, req.user.id);

  if (!image) {
    throw createError.notFound('Image not found');
  }

  if (image.status !== 'failed') {
    throw createError.badRequest('Can only retry failed images');
  }

  // Get original image
  const originalBuffer = await imageService.retrieveImage(
    image.originalImage.fileId,
    image.encryption.iv
  );

  // Reset status
  await image.markAsProcessing();

  try {
    // Process image again
    const optimizedImage = await imageService.optimizeForProcessing(originalBuffer);
    const base64Image = imageService.bufferToBase64(optimizedImage);

    const startTime = Date.now();
    const translationResult = await pythonService.translateToAnime(base64Image, {
      style: image.conversionSettings.style,
    });
    const processingTime = Date.now() - startTime;

    // Store anime image
    const animeBuffer = imageService.base64ToBuffer(translationResult.animeImage);
    const animeFilename = `anime_${req.user.id}_${Date.now()}.jpg`;
    const animeResult = await imageService.storeImage(animeBuffer, animeFilename, {
      contentType: 'image/jpeg',
      metadata: { userId: req.user.id, imageId: image._id, type: 'anime' },
    });

    // Generate thumbnail
    const thumbnailBuffer = await imageService.generateThumbnail(animeBuffer);
    const thumbFilename = `thumb_${req.user.id}_${Date.now()}.jpg`;
    const thumbResult = await imageService.storeImage(thumbnailBuffer, thumbFilename, {
      contentType: 'image/jpeg',
      metadata: { userId: req.user.id, imageId: image._id, type: 'thumbnail' },
    });

    const animeMetadata = await imageService.getImageMetadata(animeBuffer);

    // Update image record
    image.animeImage = {
      fileId: animeResult.fileId,
      filename: animeFilename,
      contentType: 'image/jpeg',
      size: animeResult.originalSize,
      width: animeMetadata.width,
      height: animeMetadata.height,
    };

    image.thumbnail = {
      fileId: thumbResult.fileId,
      filename: thumbFilename,
      contentType: 'image/jpeg',
      size: thumbResult.originalSize,
    };

    image.status = 'completed';
    image.processingTime = processingTime;
    image.processingError = null;

    await image.save();

    logger.info(`Image retry successful: ${id}`);

    res.status(200).json({
      success: true,
      message: 'Image processed successfully',
      data: {
        image: {
          id: image.publicId,
          status: image.status,
          processingTime: image.processingTime,
        },
      },
    });
  } catch (error) {
    await image.markAsFailed(error.message);
    throw createError.internal(`Processing failed: ${error.message}`);
  }
});

module.exports = {
  uploadImage,
  getImage,
  getImageInfo,
  updateImage,
  deleteImage,
  retryProcessing,
};
