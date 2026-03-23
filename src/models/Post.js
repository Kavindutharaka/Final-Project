const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const reactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['like', 'love', 'haha', 'wow', 'sad', 'angry'],
      required: true,
    },
  },
  { _id: false }
);

const postSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      unique: true,
      default: () => uuidv4(),
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    imageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Image',
      required: true,
    },
    // UUID of the Image record — used to build the public anime image URL
    imagePublicId: {
      type: String,
      required: true,
    },
    caption: {
      type: String,
      maxlength: [500, 'Caption cannot exceed 500 characters'],
      default: '',
      trim: true,
    },
    reactions: [reactionSchema],
    // Cached counts for fast sorting — updated on every react/comment action
    reactionCount: {
      type: Number,
      default: 0,
      index: true,
    },
    commentCount: {
      type: Number,
      default: 0,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Compound indexes for feed queries
postSchema.index({ isDeleted: 1, createdAt: -1 });
postSchema.index({ isDeleted: 1, reactionCount: -1, createdAt: -1 });

// Get the reaction summary: top 2 types + total count
postSchema.virtual('reactionSummary').get(function () {
  if (!this.reactions || this.reactions.length === 0) {
    return { total: 0, topTypes: [] };
  }
  const counts = {};
  this.reactions.forEach((r) => {
    counts[r.type] = (counts[r.type] || 0) + 1;
  });
  const topTypes = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([type]) => type);
  return { total: this.reactions.length, topTypes };
});

// Pre-save: set deletedAt when soft-deleting
postSchema.pre('save', function (next) {
  if (this.isModified('isDeleted') && this.isDeleted) {
    this.deletedAt = new Date();
  }
  next();
});

// Instance: get the reaction of a specific user (or null)
postSchema.methods.getUserReaction = function (userId) {
  if (!userId) return null;
  const r = this.reactions.find((r) => r.userId.toString() === userId.toString());
  return r ? r.type : null;
};

// Instance: add/change/remove reaction
postSchema.methods.setReaction = async function (userId, type) {
  const idx = this.reactions.findIndex((r) => r.userId.toString() === userId.toString());

  if (type === null) {
    // Remove reaction
    if (idx !== -1) {
      this.reactions.splice(idx, 1);
    }
  } else if (idx !== -1) {
    // Change reaction type
    this.reactions[idx].type = type;
  } else {
    // Add new reaction
    this.reactions.push({ userId, type });
  }

  this.reactionCount = this.reactions.length;
  await this.save();
};

const Post = mongoose.model('Post', postSchema);

module.exports = Post;
