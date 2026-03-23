const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    // Exactly two participants
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
    ],
    lastMessage: {
      text: { type: String, default: '' },
      senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      createdAt: { type: Date },
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    // Map of userId -> unread count
    unreadCount: {
      type: Map,
      of: Number,
      default: {},
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => { delete ret.__v; return ret; },
    },
  }
);

// Lookup conversation by participant pair
conversationSchema.index({ participants: 1 });
conversationSchema.index({ participants: 1, lastMessageAt: -1 });

// Static: find or create a conversation between two users
conversationSchema.statics.findOrCreate = async function (userIdA, userIdB) {
  let conv = await this.findOne({
    participants: { $all: [userIdA, userIdB], $size: 2 },
  });
  if (!conv) {
    conv = await this.create({ participants: [userIdA, userIdB] });
  }
  return conv;
};

const Conversation = mongoose.model('Conversation', conversationSchema);
module.exports = Conversation;
