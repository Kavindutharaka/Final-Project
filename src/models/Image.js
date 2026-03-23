const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const imageSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    publicId: {
      type: String,
      unique: true,
      default: () => uuidv4(),
      index: true,
    },
    originalImage: {
      fileId: {
        type: mongoose.Schema.Types.ObjectId,
        // Not required at creation — set after GridFS upload completes
      },
      filename: {
        type: String,
        required: true,
      },
      contentType: {
        type: String,
        required: true,
      },
      size: {
        type: Number,
        required: true,
      },
      width: {
        type: Number,
      },
      height: {
        type: Number,
      },
      checksum: {
        type: String,
      },
    },
    animeImage: {
      fileId: {
        type: mongoose.Schema.Types.ObjectId,
      },
      filename: {
        type: String,
      },
      contentType: {
        type: String,
      },
      size: {
        type: Number,
      },
      width: {
        type: Number,
      },
      height: {
        type: Number,
      },
      iv: {
        type: String,
      },
    },
    thumbnail: {
      fileId: {
        type: mongoose.Schema.Types.ObjectId,
      },
      filename: {
        type: String,
      },
      contentType: {
        type: String,
      },
      size: {
        type: Number,
      },
      iv: {
        type: String,
      },
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    processingError: {
      type: String,
    },
    processingTime: {
      type: Number, // in milliseconds
    },
    metadata: {
      title: {
        type: String,
        maxlength: 200,
        default: '',
      },
      description: {
        type: String,
        maxlength: 1000,
        default: '',
      },
      tags: [{
        type: String,
        maxlength: 50,
      }],
      originalFilename: {
        type: String,
      },
      // Original image EXIF data (if available)
      exif: {
        type: mongoose.Schema.Types.Mixed,
      },
    },
    conversionSettings: {
      style: {
        type: String,
        enum: ['default', 'portrait', 'landscape', 'artistic'],
        default: 'default',
      },
      // TODO: Add more conversion options
      // intensity: {
      //   type: Number,
      //   min: 0,
      //   max: 100,
      //   default: 50,
      // },
      // preserveColors: {
      //   type: Boolean,
      //   default: false,
      // },
    },
    isPublic: {
      type: Boolean,
      default: false,
    },
    isShared: {
      type: Boolean,
      default: false,
      index: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
    },
    // Encryption metadata
    encryption: {
      isEncrypted: {
        type: Boolean,
        default: true,
      },
      algorithm: {
        type: String,
        default: 'aes-256-cbc',
      },
      iv: {
        type: String,
      },
    },
    // TODO: Add video support
    // isVideo: {
    //   type: Boolean,
    //   default: false,
    // },
    // videoDuration: {
    //   type: Number,
    // },
    // frameCount: {
    //   type: Number,
    // },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        delete ret.__v;
        delete ret.encryption.iv;
        return ret;
      },
    },
  }
);

// Compound indexes for efficient queries
imageSchema.index({ userId: 1, createdAt: -1 });
imageSchema.index({ userId: 1, status: 1 });
imageSchema.index({ userId: 1, isDeleted: 1, createdAt: -1 });

// Virtual for total size
imageSchema.virtual('totalSize').get(function () {
  let size = this.originalImage?.size || 0;
  if (this.animeImage?.size) {
    size += this.animeImage.size;
  }
  if (this.thumbnail?.size) {
    size += this.thumbnail.size;
  }
  return size;
});

// Virtual to check if processing is complete
imageSchema.virtual('isProcessed').get(function () {
  return this.status === 'completed' && this.animeImage?.fileId;
});

// Pre-save hook for soft delete
imageSchema.pre('save', function (next) {
  if (this.isModified('isDeleted') && this.isDeleted) {
    this.deletedAt = new Date();
  }
  next();
});

// Static method to find user's images (excluding deleted)
imageSchema.statics.findByUser = function (userId, options = {}) {
  const query = this.find({
    userId,
    isDeleted: false,
  });

  if (options.status) {
    query.where('status').equals(options.status);
  }

  if (options.limit) {
    query.limit(options.limit);
  }

  if (options.skip) {
    query.skip(options.skip);
  }

  return query.sort({ createdAt: -1 });
};

// Static method to find by public ID
imageSchema.statics.findByPublicId = function (publicId, userId = null) {
  const query = { publicId, isDeleted: false };
  if (userId) {
    query.userId = userId;
  }
  return this.findOne(query);
};

// Instance method to soft delete
imageSchema.methods.softDelete = async function () {
  this.isDeleted = true;
  this.deletedAt = new Date();
  await this.save();
};

// Instance method to mark as processing
imageSchema.methods.markAsProcessing = async function () {
  this.status = 'processing';
  await this.save();
};

// Instance method to mark as completed
imageSchema.methods.markAsCompleted = async function (animeImageData, processingTime) {
  this.status = 'completed';
  this.animeImage = animeImageData;
  this.processingTime = processingTime;
  await this.save();
};

// Instance method to mark as failed
imageSchema.methods.markAsFailed = async function (error) {
  this.status = 'failed';
  this.processingError = error;
  await this.save();
};

const Image = mongoose.model('Image', imageSchema);

module.exports = Image;
