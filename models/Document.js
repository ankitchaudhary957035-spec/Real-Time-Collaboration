import mongoose from 'mongoose';
import { getModel, MockModelInstance } from '@/lib/db';

const collaboratorSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  email: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['editor', 'viewer'],
    default: 'editor'
  }
});

const versionSchema = new mongoose.Schema({
  version: {
    type: Number,
    required: true
  },
  content: {
    type: String,
    default: ''
  },
  title: {
    type: String,
    required: true
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  updatedByName: {
    type: String,
    default: 'Unknown User'
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

const documentSchema = new mongoose.Schema({
  title: {
    type: String,
    default: 'Untitled Document',
    trim: true
  },
  content: {
    type: String,
    default: ''
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  collaborators: [collaboratorSchema],
  versionHistory: [versionSchema],
  currentVersion: {
    type: Number,
    default: 1
  }
}, {
  timestamps: true
});

// Proxy wrapper around compile model (using function as target to make it constructible with "new")
const DocumentProxy = new Proxy(function() {}, {
  get(target, prop) {
    const Model = getModel('Document', documentSchema);
    return Model[prop];
  },
  construct(target, args) {
    if (global.useMockDb) {
      return new MockModelInstance('documents', args[0]);
    }
    const Model = getModel('Document', documentSchema);
    return new Model(...args);
  }
});

export default DocumentProxy;
