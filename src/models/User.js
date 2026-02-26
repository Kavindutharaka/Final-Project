const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
      index: true,
    },
    password: {
      type: String,
      minlength: [8, 'Password must be at least 8 characters'],
      select: false, // Don't include password in queries by default
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true, // Allows null values while maintaining uniqueness
      index: true,
    },
    displayName: {
      type: String,
      trim: true,
      maxlength: [100, 'Display name cannot exceed 100 characters'],
    },
    firstName: {
      type: String,
      trim: true,
      maxlength: [50, 'First name cannot exceed 50 characters'],
    },
    lastName: {
      type: String,
      trim: true,
      maxlength: [50, 'Last name cannot exceed 50 characters'],
    },
    profilePicture: {
      type: String,
      default: '',
    },
    authProvider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    lastLogin: {
      type: Date,
    },
    imageCount: {
      type: Number,
      default: 0,
    },
    storageUsed: {
      type: Number,
      default: 0, // In bytes
    },
    // TODO: Add subscription tier for premium features
    // subscriptionTier: {
    //   type: String,
    //   enum: ['free', 'basic', 'premium'],
    //   default: 'free',
    // },
    // TODO: Add rate limit tracking
    // dailyConversions: {
    //   count: { type: Number, default: 0 },
    //   lastReset: { type: Date, default: Date.now },
    // },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Index for efficient queries
userSchema.index({ createdAt: -1 });
userSchema.index({ email: 1, authProvider: 1 });

// Virtual for full name
userSchema.virtual('fullName').get(function () {
  if (this.firstName && this.lastName) {
    return `${this.firstName} ${this.lastName}`;
  }
  return this.displayName || this.email.split('@')[0];
});

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) {
    return next();
  }

  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Method to compare password
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password) {
    return false;
  }
  return bcrypt.compare(candidatePassword, this.password);
};

// Method to check if user can upload more images
userSchema.methods.canUpload = function (fileSize) {
  const maxStorage = 100 * 1024 * 1024; // 100MB default limit
  // TODO: Implement tier-based limits
  // const limits = {
  //   free: 50 * 1024 * 1024,
  //   basic: 500 * 1024 * 1024,
  //   premium: 5 * 1024 * 1024 * 1024,
  // };
  return this.storageUsed + fileSize <= maxStorage;
};

// Method to update storage usage
userSchema.methods.updateStorageUsage = async function (bytes) {
  this.storageUsed += bytes;
  this.imageCount += bytes > 0 ? 1 : -1;
  await this.save();
};

// Static method to find by email
userSchema.statics.findByEmail = function (email) {
  return this.findOne({ email: email.toLowerCase() });
};

const User = mongoose.model('User', userSchema);

module.exports = User;
