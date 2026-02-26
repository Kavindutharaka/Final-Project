const jwt = require('jsonwebtoken');
const User = require('../../src/models/User');
const Image = require('../../src/models/Image');

/**
 * Create a test user
 * @param {Object} overrides - Override default user data
 * @returns {Promise<Object>} Created user
 */
const createTestUser = async (overrides = {}) => {
  const defaultUser = {
    email: `test-${Date.now()}@example.com`,
    displayName: 'Test User',
    googleId: `google-${Date.now()}`,
    authProvider: 'google',
    isEmailVerified: true,
    isActive: true,
  };

  const user = await User.create({ ...defaultUser, ...overrides });
  return user;
};

/**
 * Create a test user with local auth (includes password)
 * @param {Object} overrides - Override default user data
 * @returns {Promise<Object>} Created user
 */
const createLocalTestUser = async (overrides = {}) => {
  const defaultUser = {
    email: `local-${Date.now()}@example.com`,
    password: 'TestPassword123!',
    displayName: 'Local Test User',
    authProvider: 'local',
    isEmailVerified: true,
    isActive: true,
  };

  const user = await User.create({ ...defaultUser, ...overrides });
  return user;
};

/**
 * Generate JWT token for testing
 * @param {Object} user - User object
 * @returns {string} JWT token
 */
const generateTestToken = (user) => {
  const payload = {
    id: user._id || user.id,
    email: user.email,
    role: user.role || 'user',
  };

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
};

/**
 * Create authorization header
 * @param {string} token - JWT token
 * @returns {Object} Authorization header object
 */
const authHeader = (token) => ({
  Authorization: `Bearer ${token}`,
});

/**
 * Create a test image record
 * @param {string} userId - User ID
 * @param {Object} overrides - Override default image data
 * @returns {Promise<Object>} Created image record
 */
const createTestImage = async (userId, overrides = {}) => {
  const defaultImage = {
    userId,
    originalImage: {
      fileId: require('mongoose').Types.ObjectId(),
      filename: 'test-original.jpg',
      contentType: 'image/jpeg',
      size: 1024,
      width: 500,
      height: 500,
    },
    status: 'completed',
    metadata: {
      title: 'Test Image',
      description: 'A test image',
      tags: ['test'],
    },
    encryption: {
      isEncrypted: true,
      algorithm: 'aes-256-cbc',
      iv: 'testiv1234567890',
    },
  };

  const image = await Image.create({ ...defaultImage, ...overrides });
  return image;
};

/**
 * Create multiple test images
 * @param {string} userId - User ID
 * @param {number} count - Number of images to create
 * @returns {Promise<Array>} Array of created images
 */
const createMultipleTestImages = async (userId, count = 5) => {
  const images = [];
  for (let i = 0; i < count; i++) {
    const image = await createTestImage(userId, {
      metadata: {
        title: `Test Image ${i + 1}`,
        description: `Description ${i + 1}`,
        tags: [`tag${i}`],
      },
    });
    images.push(image);
  }
  return images;
};

/**
 * Create a mock file buffer for upload testing
 * @returns {Buffer} Mock image buffer
 */
const createMockImageBuffer = () => {
  // Minimal valid JPEG header
  const jpegHeader = Buffer.from([
    0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46,
    0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
    0x00, 0x01, 0x00, 0x00,
  ]);

  // Add some random data to simulate image content
  const randomData = Buffer.alloc(1000);
  for (let i = 0; i < randomData.length; i++) {
    randomData[i] = Math.floor(Math.random() * 256);
  }

  // JPEG end marker
  const jpegEnd = Buffer.from([0xFF, 0xD9]);

  return Buffer.concat([jpegHeader, randomData, jpegEnd]);
};

/**
 * Wait for a specified duration
 * @param {number} ms - Milliseconds to wait
 * @returns {Promise<void>}
 */
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Clean up test data
 * @returns {Promise<void>}
 */
const cleanupTestData = async () => {
  await User.deleteMany({});
  await Image.deleteMany({});
};

module.exports = {
  createTestUser,
  createLocalTestUser,
  generateTestToken,
  authHeader,
  createTestImage,
  createMultipleTestImages,
  createMockImageBuffer,
  wait,
  cleanupTestData,
};
