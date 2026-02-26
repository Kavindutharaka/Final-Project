const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/server');
const User = require('../src/models/User');
const {
  createTestUser,
  createLocalTestUser,
  generateTestToken,
  authHeader,
} = require('./helpers/testUtils');

describe('Auth Controller', () => {
  describe('POST /api/auth/google', () => {
    it('should create new user and return token for valid Google data', async () => {
      const googleData = {
        googleId: 'google123456',
        email: 'newuser@gmail.com',
        displayName: 'New User',
        firstName: 'New',
        lastName: 'User',
        profilePicture: 'https://example.com/pic.jpg',
      };

      const res = await request(app)
        .post('/api/auth/google')
        .send(googleData);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.email).toBe(googleData.email);
      expect(res.body.data.user.displayName).toBe(googleData.displayName);

      // Verify user was created in database
      const user = await User.findOne({ email: googleData.email });
      expect(user).toBeDefined();
      expect(user.googleId).toBe(googleData.googleId);
      expect(user.authProvider).toBe('google');
    });

    it('should return existing user and token for returning Google user', async () => {
      const existingUser = await createTestUser({
        email: 'existing@gmail.com',
        googleId: 'existing-google-id',
      });

      const googleData = {
        googleId: existingUser.googleId,
        email: existingUser.email,
        displayName: 'Existing User',
      };

      const res = await request(app)
        .post('/api/auth/google')
        .send(googleData);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.id).toBe(existingUser._id.toString());
    });

    it('should return 400 for missing Google ID', async () => {
      const res = await request(app)
        .post('/api/auth/google')
        .send({ email: 'test@gmail.com' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 for missing email', async () => {
      const res = await request(app)
        .post('/api/auth/google')
        .send({ googleId: 'google123' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/auth/register', () => {
    it('should register new local user successfully', async () => {
      const userData = {
        email: 'newlocal@example.com',
        password: 'SecurePass123!',
        displayName: 'New Local User',
      };

      const res = await request(app)
        .post('/api/auth/register')
        .send(userData);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.email).toBe(userData.email);

      // Verify user was created
      const user = await User.findOne({ email: userData.email });
      expect(user).toBeDefined();
      expect(user.authProvider).toBe('local');
    });

    it('should return 409 for duplicate email', async () => {
      await createLocalTestUser({ email: 'duplicate@example.com' });

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'duplicate@example.com',
          password: 'SecurePass123!',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 for invalid email format', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'invalid-email',
          password: 'SecurePass123!',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 for weak password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: 'weak',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login local user successfully', async () => {
      const password = 'TestPassword123!';
      const user = await createLocalTestUser({ password });

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: user.email,
          password,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.email).toBe(user.email);
    });

    it('should return 401 for invalid password', async () => {
      const user = await createLocalTestUser();

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: user.email,
          password: 'WrongPassword123!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should return 401 for non-existent email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'SomePassword123!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 for Google auth user trying local login', async () => {
      const user = await createTestUser({ authProvider: 'google' });

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: user.email,
          password: 'AnyPassword123!',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('google');
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return current user profile', async () => {
      const user = await createTestUser();
      const token = generateTestToken(user);

      const res = await request(app)
        .get('/api/auth/me')
        .set(authHeader(token));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(user.email);
      expect(res.body.data.user.id).toBe(user._id.toString());
    });

    it('should return 401 without token', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should return 401 with invalid token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set(authHeader('invalid-token'));

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('PUT /api/auth/me', () => {
    it('should update user profile', async () => {
      const user = await createTestUser();
      const token = generateTestToken(user);

      const updates = {
        displayName: 'Updated Name',
        firstName: 'Updated',
        lastName: 'User',
      };

      const res = await request(app)
        .put('/api/auth/me')
        .set(authHeader(token))
        .send(updates);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.displayName).toBe(updates.displayName);

      // Verify database was updated
      const updatedUser = await User.findById(user._id);
      expect(updatedUser.displayName).toBe(updates.displayName);
    });

    it('should return 401 without authentication', async () => {
      const res = await request(app)
        .put('/api/auth/me')
        .send({ displayName: 'New Name' });

      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('should return new token for valid user', async () => {
      const user = await createTestUser();
      const token = generateTestToken(user);

      const res = await request(app)
        .post('/api/auth/refresh')
        .set(authHeader(token));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.token).not.toBe(token); // Should be a new token
    });

    it('should return 401 without token', async () => {
      const res = await request(app).post('/api/auth/refresh');

      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('should successfully logout', async () => {
      const user = await createTestUser();
      const token = generateTestToken(user);

      const res = await request(app)
        .post('/api/auth/logout')
        .set(authHeader(token));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toContain('Logged out');
    });
  });
});
