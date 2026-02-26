require('dotenv').config();

const config = {
  // Server
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3000,

  // MongoDB
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/photo-anime-converter',
  mongoDbName: process.env.MONGO_DB_NAME || 'photo-anime-converter',

  // JWT
  jwtSecret: process.env.JWT_SECRET || 'default-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  // Google OAuth
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackUrl: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/api/auth/google/callback',
  },

  // Python Service (AnimeGANv3)
  pythonServiceUrl: process.env.PYTHON_SERVICE_URL || 'http://127.0.0.1:8000',

  // Encryption
  encryptionKey: process.env.ENCRYPTION_KEY || 'default-32-char-encryption-key!',

  // Frontend (CORS)
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3001',

  // Rate Limiting
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 100,
  },

  // File Upload
  upload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE, 10) || 10 * 1024 * 1024, // 10MB
    allowedTypes: (process.env.ALLOWED_FILE_TYPES || 'image/jpeg,image/png,image/jpg').split(','),
  },

  // Logging
  logLevel: process.env.LOG_LEVEL || 'info',
};

// Validate required configuration
const requiredConfig = ['jwtSecret'];
if (config.nodeEnv === 'production') {
  requiredConfig.push('google.clientId', 'google.clientSecret', 'encryptionKey');
}

const validateConfig = () => {
  const missingConfig = [];
  requiredConfig.forEach((key) => {
    const keys = key.split('.');
    let value = config;
    keys.forEach((k) => {
      value = value?.[k];
    });
    if (!value || value.includes('default') || value.includes('change-in-production')) {
      missingConfig.push(key);
    }
  });

  if (missingConfig.length > 0 && config.nodeEnv === 'production') {
    throw new Error(`Missing required configuration: ${missingConfig.join(', ')}`);
  }
};

validateConfig();

module.exports = config;
