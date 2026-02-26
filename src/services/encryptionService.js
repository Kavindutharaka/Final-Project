const crypto = require('crypto');
const CryptoJS = require('crypto-js');
const config = require('../config');
const logger = require('../utils/logger');

const ALGORITHM = 'aes-256-cbc';
const IV_LENGTH = 16;
const KEY_LENGTH = 32;

/**
 * Derive encryption key from config
 * Ensures key is exactly 32 bytes for AES-256
 */
const getEncryptionKey = () => {
  const configKey = config.encryptionKey;
  // Hash the key to ensure it's exactly 32 bytes
  return crypto.createHash('sha256').update(configKey).digest();
};

/**
 * Encrypt buffer data using AES-256-CBC
 * @param {Buffer} buffer - Data to encrypt
 * @returns {Object} Encrypted data with IV
 */
const encryptBuffer = (buffer) => {
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const key = getEncryptionKey();

    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);

    return {
      encryptedData: encrypted,
      iv: iv.toString('hex'),
      algorithm: ALGORITHM,
    };
  } catch (error) {
    logger.error('Encryption error:', error);
    throw new Error('Failed to encrypt data');
  }
};

/**
 * Decrypt buffer data using AES-256-CBC
 * @param {Buffer} encryptedData - Encrypted data
 * @param {string} ivHex - Initialization vector as hex string
 * @returns {Buffer} Decrypted data
 */
const decryptBuffer = (encryptedData, ivHex) => {
  try {
    const iv = Buffer.from(ivHex, 'hex');
    const key = getEncryptionKey();

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    const decrypted = Buffer.concat([decipher.update(encryptedData), decipher.final()]);

    return decrypted;
  } catch (error) {
    logger.error('Decryption error:', error);
    throw new Error('Failed to decrypt data');
  }
};

/**
 * Encrypt string data
 * @param {string} text - Text to encrypt
 * @returns {Object} Encrypted data with IV
 */
const encryptString = (text) => {
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const key = getEncryptionKey();

    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    return {
      encryptedData: encrypted,
      iv: iv.toString('hex'),
    };
  } catch (error) {
    logger.error('String encryption error:', error);
    throw new Error('Failed to encrypt string');
  }
};

/**
 * Decrypt string data
 * @param {string} encryptedHex - Encrypted data as hex string
 * @param {string} ivHex - Initialization vector as hex string
 * @returns {string} Decrypted string
 */
const decryptString = (encryptedHex, ivHex) => {
  try {
    const iv = Buffer.from(ivHex, 'hex');
    const key = getEncryptionKey();

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (error) {
    logger.error('String decryption error:', error);
    throw new Error('Failed to decrypt string');
  }
};

/**
 * Encrypt base64 image data
 * @param {string} base64Data - Base64 encoded image
 * @returns {Object} Encrypted data with IV
 */
const encryptBase64Image = (base64Data) => {
  const buffer = Buffer.from(base64Data, 'base64');
  return encryptBuffer(buffer);
};

/**
 * Decrypt to base64 image data
 * @param {Buffer} encryptedData - Encrypted image data
 * @param {string} ivHex - Initialization vector as hex string
 * @returns {string} Base64 encoded image
 */
const decryptToBase64 = (encryptedData, ivHex) => {
  const decrypted = decryptBuffer(encryptedData, ivHex);
  return decrypted.toString('base64');
};

/**
 * Hash sensitive data for comparison (one-way)
 * @param {string} data - Data to hash
 * @returns {string} Hashed data
 */
const hashData = (data) => {
  return crypto.createHash('sha256').update(data).digest('hex');
};

/**
 * Generate secure random token
 * @param {number} length - Token length in bytes
 * @returns {string} Random token as hex string
 */
const generateSecureToken = (length = 32) => {
  return crypto.randomBytes(length).toString('hex');
};

/**
 * Verify data integrity using HMAC
 * @param {Buffer|string} data - Data to verify
 * @param {string} signature - Expected HMAC signature
 * @returns {boolean} Whether signature is valid
 */
const verifyHMAC = (data, signature) => {
  const key = getEncryptionKey();
  const computed = crypto.createHmac('sha256', key).update(data).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(signature));
};

/**
 * Create HMAC signature for data
 * @param {Buffer|string} data - Data to sign
 * @returns {string} HMAC signature
 */
const createHMAC = (data) => {
  const key = getEncryptionKey();
  return crypto.createHmac('sha256', key).update(data).digest('hex');
};

module.exports = {
  encryptBuffer,
  decryptBuffer,
  encryptString,
  decryptString,
  encryptBase64Image,
  decryptToBase64,
  hashData,
  generateSecureToken,
  verifyHMAC,
  createHMAC,
  ALGORITHM,
};
