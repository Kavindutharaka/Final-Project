const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const imageRoutes = require('./imageRoutes');
const libraryRoutes = require('./libraryRoutes');
const feedRoutes = require('./feedRoutes');
const profileRoutes = require('./profileRoutes');
const messageRoutes = require('./messageRoutes');

const { pythonService } = require('../services');
const logger = require('../utils/logger');

// Mount routes
router.use('/auth', authRoutes);
router.use('/', imageRoutes);
router.use('/library', libraryRoutes);
router.use('/feed', feedRoutes);
router.use('/profile', profileRoutes);
router.use('/messages', messageRoutes);

/**
 * @route   GET /api/health
 * @desc    Health check endpoint
 * @access  Public
 */
router.get('/health', async (req, res) => {
  const pythonHealthy = await pythonService.checkHealth();

  res.status(200).json({
    success: true,
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        api: 'healthy',
        database: 'healthy', // If this endpoint is reached, DB is connected
        pythonService: pythonHealthy ? 'healthy' : 'unavailable',
      },
    },
  });
});

/**
 * @route   GET /api/status
 * @desc    Get API status and service info
 * @access  Public
 */
router.get('/status', async (req, res) => {
  const pythonStatus = await pythonService.getServiceStatus();

  res.status(200).json({
    success: true,
    data: {
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      services: {
        pythonService: pythonStatus,
      },
    },
  });
});

module.exports = router;
