const passport = require('passport');
const User = require('../models/User');
const { generateToken } = require('../middleware/auth');
const { asyncHandler, createError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');
const config = require('../config');

/**
 * Initiate Google OAuth login
 * GET /api/auth/google
 */
const googleAuth = passport.authenticate('google', {
  scope: ['profile', 'email'],
  session: false,
});

/**
 * Google OAuth callback handler
 * GET /api/auth/google/callback
 */
const googleCallback = (req, res, next) => {
  passport.authenticate('google', { session: false }, (err, user, info) => {
    if (err) {
      logger.error('Google OAuth error:', err);
      return res.redirect(`${config.frontendUrl}/auth/error?message=${encodeURIComponent('Authentication failed')}`);
    }

    if (!user) {
      const message = info?.message || 'Authentication failed';
      return res.redirect(`${config.frontendUrl}/auth/error?message=${encodeURIComponent(message)}`);
    }

    // Generate JWT token
    const token = generateToken(user);

    // Redirect to frontend with token
    res.redirect(`${config.frontendUrl}/auth/success?token=${token}`);
  })(req, res, next);
};

/**
 * Handle Google OAuth token (from frontend)
 * POST /api/auth/google
 */
const googleTokenAuth = asyncHandler(async (req, res) => {
  const { googleId, email, displayName, firstName, lastName, profilePicture } = req.body;

  if (!googleId || !email) {
    throw createError.badRequest('Google ID and email are required');
  }

  // Find or create user
  let user = await User.findOne({
    $or: [{ googleId }, { email: email.toLowerCase() }],
  });

  if (user) {
    // Update existing user
    if (!user.googleId) {
      user.googleId = googleId;
      user.authProvider = 'google';
    }
    user.lastLogin = new Date();
    if (profilePicture) user.profilePicture = profilePicture;
    // Auto-assign username if missing
    if (!user.username) {
      user.username = await User.generateUsername(displayName || email.split('@')[0]);
    }
    await user.save();
  } else {
    // Create new user — generate unique username from display name
    const generatedUsername = await User.generateUsername(displayName || email.split('@')[0]);
    user = await User.create({
      googleId,
      email: email.toLowerCase(),
      username: generatedUsername,
      displayName: displayName || email.split('@')[0],
      firstName: firstName || '',
      lastName: lastName || '',
      profilePicture: profilePicture || '',
      authProvider: 'google',
      isEmailVerified: true,
      lastLogin: new Date(),
    });
  }

  // Generate token
  const token = generateToken(user);

  logger.info(`User authenticated via Google: ${user.email}`);

  res.status(200).json({
    success: true,
    message: 'Authentication successful',
    data: {
      token,
      user: {
        id: user._id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        firstName: user.firstName,
        lastName: user.lastName,
        profilePicture: user.profilePicture,
        bio: user.bio || '',
        coverImage: user.coverImage || '',
        role: user.role,
        createdAt: user.createdAt,
      },
    },
  });
});

/**
 * Register new user (local auth - for future implementation)
 * POST /api/auth/register
 */
const register = asyncHandler(async (req, res) => {
  const { email, password, displayName } = req.body;

  // Check if user exists
  const existingUser = await User.findByEmail(email);
  if (existingUser) {
    throw createError.conflict('User with this email already exists');
  }

  // Generate unique username from display name or email prefix
  const generatedUsername = await User.generateUsername(displayName || email.split('@')[0]);

  // Create user
  const user = await User.create({
    email,
    password,
    username: generatedUsername,
    displayName: displayName || email.split('@')[0],
    authProvider: 'local',
  });

  // Generate token
  const token = generateToken(user);

  logger.info(`New user registered: ${user.email}`);

  res.status(201).json({
    success: true,
    message: 'Registration successful',
    data: {
      token,
      user: {
        id: user._id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        bio: user.bio || '',
        coverImage: user.coverImage || '',
        role: user.role,
        createdAt: user.createdAt,
      },
    },
  });
});

/**
 * Login user (local auth)
 * POST /api/auth/login
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Find user with password
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

  if (!user) {
    throw createError.unauthorized('Invalid email or password');
  }

  // Check if user uses local auth
  if (user.authProvider !== 'local') {
    throw createError.badRequest(`Please login using ${user.authProvider}`);
  }

  // Verify password
  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw createError.unauthorized('Invalid email or password');
  }

  // Check if account is active
  if (!user.isActive) {
    throw createError.forbidden('Account is deactivated');
  }

  // Update last login
  user.lastLogin = new Date();
  await user.save();

  // Generate token
  const token = generateToken(user);

  logger.info(`User logged in: ${user.email}`);

  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: {
      token,
      user: {
        id: user._id,
        email: user.email,
        displayName: user.displayName,
        firstName: user.firstName,
        lastName: user.lastName,
        profilePicture: user.profilePicture,
        role: user.role,
      },
    },
  });
});

/**
 * Get current user profile
 * GET /api/auth/me
 */
const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    throw createError.notFound('User not found');
  }

  res.status(200).json({
    success: true,
    data: {
      user: {
        id: user._id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        firstName: user.firstName,
        lastName: user.lastName,
        profilePicture: user.profilePicture,
        bio: user.bio || '',
        coverImage: user.coverImage || '',
        role: user.role,
        authProvider: user.authProvider,
        isEmailVerified: user.isEmailVerified,
        imageCount: user.imageCount,
        storageUsed: user.storageUsed,
        createdAt: user.createdAt,
        lastLogin: user.lastLogin,
      },
    },
  });
});

/**
 * Update user profile
 * PUT /api/auth/me
 */
const updateMe = asyncHandler(async (req, res) => {
  const { displayName, firstName, lastName } = req.body;

  const user = await User.findById(req.user.id);

  if (!user) {
    throw createError.notFound('User not found');
  }

  // Update allowed fields
  if (displayName) user.displayName = displayName;
  if (firstName) user.firstName = firstName;
  if (lastName) user.lastName = lastName;

  await user.save();

  logger.info(`User profile updated: ${user.email}`);

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: {
      user: {
        id: user._id,
        email: user.email,
        displayName: user.displayName,
        firstName: user.firstName,
        lastName: user.lastName,
        profilePicture: user.profilePicture,
      },
    },
  });
});

/**
 * Refresh JWT token
 * POST /api/auth/refresh
 */
const refreshToken = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);

  if (!user || !user.isActive) {
    throw createError.unauthorized('Invalid user');
  }

  const token = generateToken(user);

  res.status(200).json({
    success: true,
    data: { token },
  });
});

/**
 * Logout (client-side token removal, but can be used for logging)
 * POST /api/auth/logout
 */
const logout = asyncHandler(async (req, res) => {
  // In a JWT-based system, logout is typically handled client-side
  // This endpoint can be used for logging or future token blacklisting
  logger.info(`User logged out: ${req.user.email}`);

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
});

module.exports = {
  googleAuth,
  googleCallback,
  googleTokenAuth,
  register,
  login,
  getMe,
  updateMe,
  refreshToken,
  logout,
};
