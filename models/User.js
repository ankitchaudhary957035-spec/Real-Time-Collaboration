import mongoose from 'mongoose';
import { getModel, MockModelInstance } from '@/lib/db';

const notificationSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['share', 'mention', 'info'],
    required: true
  },
  senderName: {
    type: String,
    required: true
  },
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document'
  },
  documentTitle: {
    type: String
  },
  message: {
    type: String,
    required: true
  },
  read: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true
  },
  avatarUrl: {
    type: String
  },
  color: {
    type: String,
    default: () => {
      const colors = [
        '#F87171', '#FB923C', '#FBBF24', '#34D399', 
        '#60A5FA', '#818CF8', '#A78BFA', '#F472B6',
        '#10B981', '#3B82F6', '#6366F1', '#EC4899'
      ];
      return colors[Math.floor(Math.random() * colors.length)];
    }
  },
  notifications: [notificationSchema],
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Proxy wrapper around compile model (using function as target to make it constructible with "new")
const UserProxy = new Proxy(function() {}, {
  get(target, prop) {
    const Model = getModel('User', userSchema);
    return Model[prop];
  },
  construct(target, args) {
    if (global.useMockDb) {
      return new MockModelInstance('users', args[0]);
    }
    const Model = getModel('User', userSchema);
    return new Model(...args);
  }
});

export default UserProxy;
