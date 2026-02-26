const axios = require('axios');
const FormData = require('form-data');
const config = require('../config');
const logger = require('../utils/logger');

// Create axios instance for AnimeGAN service
const pythonClient = axios.create({
  baseURL: config.pythonServiceUrl,
  timeout: 300000, // 5 minutes — AnimeGAN inference can take 1-3 min on large images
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
 * Convert image to anime style using AnimeGANv3 service
 * Sends multipart/form-data to POST /api/generate-image
 * and receives a binary PNG response.
 *
 * @param {string} base64Image - Base64 encoded image
 * @param {Object} options - Conversion options (style, etc.)
 * @returns {Promise<Object>} Conversion result with anime image as base64
 */
const translateToAnime = async (base64Image, options = {}) => {
  try {
    const startTime = Date.now();

    // Convert base64 string back to binary buffer
    const imageBuffer = Buffer.from(base64Image, 'base64');
    logger.info(`[DEBUG] PYTHON 1 — imageBuffer size: ${imageBuffer.length}B`);

    // Build multipart/form-data using form-data npm package (Axios Node.js compatible)
    const formData = new FormData();
    formData.append('image', imageBuffer, {
      filename: 'image.jpg',
      contentType: 'image/jpeg',
    });

    const headers = formData.getHeaders();
    logger.info(`[DEBUG] PYTHON 2 — FormData ready | Content-Type: ${headers['content-type']}`);
    logger.info(`[DEBUG] PYTHON 3 — POSTing to ${config.pythonServiceUrl}/api/generate-image ...`);

    // POST to AnimeGANv3 endpoint, expect binary PNG back
    const response = await pythonClient.post('/api/generate-image', formData, {
      headers,
      responseType: 'arraybuffer',
    });

    logger.info(`[DEBUG] PYTHON 4 — Response received: status=${response.status} | data byteLength=${response.data?.byteLength ?? response.data?.length}B`);

    const processingTime = Date.now() - startTime;

    // Convert binary PNG response to base64 for downstream use
    const animeBase64 = Buffer.from(response.data).toString('base64');

    logger.info(`[DEBUG] PYTHON 5 — animeBase64 length: ${animeBase64.length} chars | total time: ${processingTime}ms`);

    return {
      success: true,
      animeImage: animeBase64,
      processingTime,
      metadata: {
        style: options.style || 'default',
        processed: true,
      },
    };
  } catch (error) {
    logger.error(`[DEBUG] PYTHON ERROR — code=${error.code} | status=${error.response?.status} | message=${error.message}`);

    if (error.code === 'ECONNREFUSED') {
      logger.error('AnimeGAN service connection refused. Is the service running on port 8000?');
      throw new Error('Image processing service is currently unavailable');
    }

    if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
      logger.error('AnimeGAN service request timeout');
      throw new Error('Image processing timed out. Please try again with a smaller image.');
    }

    if (error.response?.status === 400) {
      // response.data is arraybuffer — convert to string for readable error
      const detail = error.response.data
        ? Buffer.from(error.response.data).toString()
        : 'Invalid image format';
      logger.error(`[DEBUG] PYTHON 400 detail: ${detail}`);
      throw new Error(detail);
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
 * Check if AnimeGAN service is healthy
 * @returns {Promise<boolean>} Service health status
 */
const checkHealth = async () => {
  try {
    const response = await pythonClient.get('/', {
      timeout: 5000,
    });
    return response.status === 200;
  } catch (error) {
    logger.warn('Python service health check failed:', error.message);
    return false;
  }
};

/**
 * Get AnimeGAN service status and capabilities
 * @returns {Promise<Object>} Service status info
 */
const getServiceStatus = async () => {
  try {
    const response = await pythonClient.get('/', {
      timeout: 5000,
    });

    return {
      available: true,
      model: 'AnimeGANv3_Hayao',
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
 * Generate segmentation mask (not supported by AnimeGANv3 service)
 * @returns {Promise<Object>} Not implemented result
 */
const generateSegmentationMask = async () => {
  return {
    success: false,
    mask: null,
    error: 'Segmentation not supported by AnimeGANv3 service',
  };
};

module.exports = {
  translateToAnime,
  checkHealth,
  getServiceStatus,
  generateSegmentationMask,
  pythonClient,
};
