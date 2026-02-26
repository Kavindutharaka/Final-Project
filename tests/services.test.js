const { encryptionService } = require('../src/services');

describe('Encryption Service', () => {
  const testData = 'This is test data to encrypt';
  const testBuffer = Buffer.from('Test buffer data for encryption');

  describe('encryptString / decryptString', () => {
    it('should encrypt and decrypt string correctly', () => {
      const { encryptedData, iv } = encryptionService.encryptString(testData);

      expect(encryptedData).toBeDefined();
      expect(iv).toBeDefined();
      expect(encryptedData).not.toBe(testData);

      const decrypted = encryptionService.decryptString(encryptedData, iv);
      expect(decrypted).toBe(testData);
    });

    it('should produce different ciphertext for same input (due to random IV)', () => {
      const result1 = encryptionService.encryptString(testData);
      const result2 = encryptionService.encryptString(testData);

      expect(result1.encryptedData).not.toBe(result2.encryptedData);
      expect(result1.iv).not.toBe(result2.iv);
    });
  });

  describe('encryptBuffer / decryptBuffer', () => {
    it('should encrypt and decrypt buffer correctly', () => {
      const { encryptedData, iv } = encryptionService.encryptBuffer(testBuffer);

      expect(encryptedData).toBeDefined();
      expect(Buffer.isBuffer(encryptedData)).toBe(true);
      expect(iv).toBeDefined();

      const decrypted = encryptionService.decryptBuffer(encryptedData, iv);
      expect(decrypted.equals(testBuffer)).toBe(true);
    });

    it('should handle empty buffer', () => {
      const emptyBuffer = Buffer.from('');
      const { encryptedData, iv } = encryptionService.encryptBuffer(emptyBuffer);

      const decrypted = encryptionService.decryptBuffer(encryptedData, iv);
      expect(decrypted.length).toBe(0);
    });

    it('should handle large buffer', () => {
      const largeBuffer = Buffer.alloc(1024 * 100); // 100KB
      largeBuffer.fill('A');

      const { encryptedData, iv } = encryptionService.encryptBuffer(largeBuffer);
      const decrypted = encryptionService.decryptBuffer(encryptedData, iv);

      expect(decrypted.equals(largeBuffer)).toBe(true);
    });
  });

  describe('hashData', () => {
    it('should produce consistent hash for same input', () => {
      const hash1 = encryptionService.hashData(testData);
      const hash2 = encryptionService.hashData(testData);

      expect(hash1).toBe(hash2);
    });

    it('should produce different hash for different input', () => {
      const hash1 = encryptionService.hashData('data1');
      const hash2 = encryptionService.hashData('data2');

      expect(hash1).not.toBe(hash2);
    });

    it('should produce 64-character hex string (SHA-256)', () => {
      const hash = encryptionService.hashData(testData);
      expect(hash.length).toBe(64);
      expect(/^[a-f0-9]+$/.test(hash)).toBe(true);
    });
  });

  describe('generateSecureToken', () => {
    it('should generate token of specified length', () => {
      const token16 = encryptionService.generateSecureToken(16);
      const token32 = encryptionService.generateSecureToken(32);

      expect(token16.length).toBe(32); // 16 bytes = 32 hex chars
      expect(token32.length).toBe(64); // 32 bytes = 64 hex chars
    });

    it('should generate unique tokens', () => {
      const tokens = new Set();
      for (let i = 0; i < 100; i++) {
        tokens.add(encryptionService.generateSecureToken());
      }
      expect(tokens.size).toBe(100);
    });

    it('should generate valid hex string', () => {
      const token = encryptionService.generateSecureToken();
      expect(/^[a-f0-9]+$/.test(token)).toBe(true);
    });
  });

  describe('HMAC functions', () => {
    it('should create and verify HMAC', () => {
      const data = 'data to sign';
      const signature = encryptionService.createHMAC(data);

      expect(signature).toBeDefined();
      expect(signature.length).toBe(64); // SHA-256 HMAC

      const isValid = encryptionService.verifyHMAC(data, signature);
      expect(isValid).toBe(true);
    });

    it('should reject tampered data', () => {
      const data = 'original data';
      const signature = encryptionService.createHMAC(data);

      const isValid = encryptionService.verifyHMAC('tampered data', signature);
      expect(isValid).toBe(false);
    });

    it('should reject tampered signature', () => {
      const data = 'data to sign';
      const signature = encryptionService.createHMAC(data);
      const tamperedSignature = signature.replace(/^./, 'f');

      const isValid = encryptionService.verifyHMAC(data, tamperedSignature);
      expect(isValid).toBe(false);
    });
  });

  describe('Base64 image encryption', () => {
    it('should encrypt and decrypt base64 image data', () => {
      const base64Image = Buffer.from('fake-image-data').toString('base64');

      const { encryptedData, iv } = encryptionService.encryptBase64Image(base64Image);
      const decrypted = encryptionService.decryptToBase64(encryptedData, iv);

      expect(decrypted).toBe(base64Image);
    });
  });
});
