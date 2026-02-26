const jwt = require('jsonwebtoken');
const { generateToken, verifyToken, extractToken } = require('../src/middleware/auth');
const { ApiError, createError } = require('../src/middleware/errorHandler');
const { createTestUser } = require('./helpers/testUtils');

describe('Auth Middleware', () => {
  describe('generateToken', () => {
    it('should generate valid JWT token', async () => {
      const user = await createTestUser();
      const token = generateToken(user);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');

      // Verify token is valid
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      expect(decoded.id).toBe(user._id.toString());
      expect(decoded.email).toBe(user.email);
    });

    it('should include user role in token', async () => {
      const user = await createTestUser({ role: 'admin' });
      const token = generateToken(user);
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      expect(decoded.role).toBe('admin');
    });
  });

  describe('verifyToken', () => {
    it('should return decoded payload for valid token', async () => {
      const user = await createTestUser();
      const token = generateToken(user);
      const decoded = verifyToken(token);

      expect(decoded).toBeDefined();
      expect(decoded.id).toBe(user._id.toString());
    });

    it('should return null for invalid token', () => {
      const decoded = verifyToken('invalid-token');
      expect(decoded).toBeNull();
    });

    it('should return null for expired token', () => {
      const expiredToken = jwt.sign(
        { id: 'test', email: 'test@test.com' },
        process.env.JWT_SECRET,
        { expiresIn: '-1h' }
      );
      const decoded = verifyToken(expiredToken);
      expect(decoded).toBeNull();
    });
  });

  describe('extractToken', () => {
    it('should extract token from Authorization header', () => {
      const mockReq = {
        headers: { authorization: 'Bearer test-token-123' },
        query: {},
      };
      const token = extractToken(mockReq);
      expect(token).toBe('test-token-123');
    });

    it('should extract token from query parameter', () => {
      const mockReq = {
        headers: {},
        query: { token: 'query-token-456' },
      };
      const token = extractToken(mockReq);
      expect(token).toBe('query-token-456');
    });

    it('should return null if no token present', () => {
      const mockReq = { headers: {}, query: {} };
      const token = extractToken(mockReq);
      expect(token).toBeNull();
    });

    it('should return null for non-Bearer authorization', () => {
      const mockReq = {
        headers: { authorization: 'Basic credentials' },
        query: {},
      };
      const token = extractToken(mockReq);
      expect(token).toBeNull();
    });
  });
});

describe('Error Handler', () => {
  describe('ApiError', () => {
    it('should create error with status code and message', () => {
      const error = new ApiError(400, 'Bad Request');
      expect(error.statusCode).toBe(400);
      expect(error.message).toBe('Bad Request');
      expect(error.isOperational).toBe(true);
    });

    it('should include details when provided', () => {
      const details = { field: 'email', issue: 'invalid format' };
      const error = new ApiError(400, 'Validation Error', details);
      expect(error.details).toEqual(details);
    });
  });

  describe('createError helpers', () => {
    it('should create badRequest error', () => {
      const error = createError.badRequest('Invalid input');
      expect(error.statusCode).toBe(400);
      expect(error.message).toBe('Invalid input');
    });

    it('should create unauthorized error', () => {
      const error = createError.unauthorized();
      expect(error.statusCode).toBe(401);
    });

    it('should create forbidden error', () => {
      const error = createError.forbidden();
      expect(error.statusCode).toBe(403);
    });

    it('should create notFound error', () => {
      const error = createError.notFound('User not found');
      expect(error.statusCode).toBe(404);
      expect(error.message).toBe('User not found');
    });

    it('should create conflict error', () => {
      const error = createError.conflict('Email already exists');
      expect(error.statusCode).toBe(409);
    });

    it('should create internal error', () => {
      const error = createError.internal();
      expect(error.statusCode).toBe(500);
    });
  });
});
