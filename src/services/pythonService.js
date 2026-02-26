const axios = require('axios');
const config = require('../config');
const logger = require('../utils/logger');

// Create axios instance for Python service
const pythonClient = axios.create({
  baseURL: config.pythonServiceUrl,
  timeout: 60000, // 60 seconds timeout for image processing
  headers: {
    'Content-Type': 'application/json',
  },
  maxContentLength: 50 * 1024 * 1024, // 50MB max
  maxBodyLength: 50 * 1024 * 1024,
});

// Request interceptor for logging
pythonClient.interceptors.request.use(
  (requestConfig) => {
    logger.info(`Python service request: ${requestConfig.method?.toUpperCase()} ${requestConfig.url}`);
    return requestConfig;
  },
  (error) => {
    logger.error('Python service request error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for logging
pythonClient.interceptors.response.use(
  (response) => {
    logger.info(`Python service response: ${response.status} from ${response.config.url}`);
    return response;
  },
  (error) => {
    if (error.response) {
      logger.error(`Python service error response: ${error.response.status}`, {
        url: error.config?.url,
        data: error.response.data,
      });
    } else if (error.request) {
      logger.error('Python service no response received:', {
        url: error.config?.url,
        message: error.message,
      });
    } else {
      logger.error('Python service request setup error:', error.message);
    }
    return Promise.reject(error);
  }
);

/**
 * Convert image to anime style using Python GAN service
 * @param {string} base64Image - Base64 encoded image
 * @param {Object} options - Conversion options
 * @returns {Promise<Object>} Conversion result with anime image
 */
const translateToAnime = async (base64Image, options = {}) => {
  const {
    style = 'default',
    // TODO: Add more options as Python service supports them
    // intensity = 50,
    // preserveColors = false,
  } = options;

  try {
    const startTime = Date.now();

    const response = await pythonClient.post('/translate', {
      image: base64Image,
      style,
      // Additional options for future expansion
      options: {
        ...options,
      },
    });

    const processingTime = Date.now() - startTime;

    if (!response.data || !response.data.anime_image) {
      throw new Error('Invalid response from Python service: missing anime_image');
    }

    logger.info(`Anime translation completed in ${processingTime}ms`);

    return {
      success: true,
      animeImage: response.data.anime_image,
      processingTime,
      metadata: response.data.metadata || {},
    };
  } catch (error) {
    // Handle specific error types
    if (error.code === 'ECONNREFUSED') {
      logger.error('Python service connection refused. Is the service running?');
      throw new Error('Image processing service is currently unavailable');
    }

    if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
      logger.error('Python service request timeout');
      throw new Error('Image processing timed out. Please try again with a smaller image.');
    }

    if (error.response?.status === 400) {
      throw new Error(error.response.data?.error || 'Invalid image format');
    }

    if (error.response?.status === 413) {
      throw new Error('Image is too large for processing');
    }

    if (error.response?.status === 503) {
      throw new Error('Image processing service is overloaded. Please try again later.');
    }

    throw error;
  }
};

/**
 * Check if Python service is healthy
 * @returns {Promise<boolean>} Service health status
 */
const checkHealth = async () => {
  try {
    const response = await pythonClient.get('/health', {
      timeout: 5000,
    });
    return response.status === 200;
  } catch (error) {
    logger.warn('Python service health check failed:', error.message);
    return false;
  }
};

/**
 * Get Python service status and capabilities
 * @returns {Promise<Object>} Service status info
 */
const getServiceStatus = async () => {
  try {
    const response = await pythonClient.get('/status', {
      timeout: 5000,
    });

    return {
      available: true,
      ...response.data,
    };
  } catch (error) {
    return {
      available: false,
      error: error.message,
    };
  }
};

/**
 * Generate segmentation mask for image (if supported by Python service)
 * @param {string} base64Image - Base64 encoded image
 * @returns {Promise<Object>} Segmentation result
 */
const generateSegmentationMask = async (base64Image) => {
  try {
    const response = await pythonClient.post('/segment', {
      image: base64Image,
    });

    return {
      success: true,
      mask: response.data.mask,
      metadata: response.data.metadata || {},
    };
  } catch (error) {
    // Segmentation is optional, log and return null
    logger.warn('Segmentation mask generation failed:', error.message);
    return {
      success: false,
      mask: null,
      error: error.message,
    };
  }
};

// TODO: Add batch processing support
// const translateBatch = async (images, options = {}) => {
//   // Batch processing for multiple images
//   const results = await Promise.allSettled(
//     images.map((img) => translateToAnime(img, options))
//   );
//   return results;
// };

// TODO: Add video frame processing support
// const translateVideoFrame = async (frame, options = {}) => {
//   // Process single video frame
// };

module.exports = {
  translateToAnime,
  checkHealth,
  getServiceStatus,
  generateSegmentationMask,
  pythonClient,
};
