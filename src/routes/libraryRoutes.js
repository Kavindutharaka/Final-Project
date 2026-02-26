const express = require('express');
const router = express.Router();
const { libraryController, imageController } = require('../controllers');
const { authenticate } = require('../middleware');
const { validationRules, withValidation } = require('../middleware/validation');

/**
 * @route   GET /api/library
 * @desc    Get user's image library with pagination
 * @access  Private
 * @query   page, limit, status, sortBy, sortOrder, search
 */
router.get(
  '/',
  authenticate,
  withValidation(validationRules.libraryQuery),
  libraryController.getLibrary
);

/**
 * @route   GET /api/library/stats
 * @desc    Get library statistics
 * @access  Private
 */
router.get('/stats', authenticate, libraryController.getLibraryStats);

/**
 * @route   GET /api/library/recent
 * @desc    Get recently processed images
 * @access  Private
 * @query   limit (default: 10, max: 20)
 */
router.get('/recent', authenticate, libraryController.getRecentImages);

/**
 * @route   GET /api/library/search
 * @desc    Search images in library
 * @access  Private
 * @query   q, tags, status, dateFrom, dateTo, limit, page
 */
router.get('/search', authenticate, libraryController.searchLibrary);

/**
 * @route   GET /api/library/export
 * @desc    Export library metadata as JSON
 * @access  Private
 */
router.get('/export', authenticate, libraryController.exportLibrary);

/**
 * @route   DELETE /api/library/bulk
 * @desc    Bulk delete images
 * @access  Private
 * @body    { imageIds: string[], permanent?: boolean }
 * NOTE: Must be defined before /:id so "bulk" isn't captured as an id param
 */
router.delete('/bulk', authenticate, libraryController.bulkDeleteImages);

/**
 * @route   DELETE /api/library/:id
 * @desc    Delete a single image from the library
 * @access  Private
 */
router.delete(
  '/:id',
  authenticate,
  withValidation(validationRules.imageId),
  imageController.deleteImage
);

module.exports = router;
