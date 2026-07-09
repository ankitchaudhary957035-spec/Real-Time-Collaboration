import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readynest-collab';

// On Vercel serverless, write database to writeable /tmp folder to avoid EROFS errors
const isVercel = process.env.VERCEL === '1';
const DB_PATH = isVercel 
  ? path.join('/tmp', 'collab_db.json') 
  : path.join(process.cwd(), 'collab_db.json');

// Initialize local JSON DB structure
function readDb() {
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify({ users: [], documents: [] }, null, 2));
  }
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
  } catch (e) {
    return { users: [], documents: [] };
  }
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

// 1. Mock Mongoose Model Instance
export class MockModelInstance {
  constructor(collectionName, data) {
    this._collection = collectionName;
    Object.assign(this, data);
    if (!this._id) {
      this._id = Math.random().toString(36).substring(2, 11) + '_' + Date.now().toString().slice(-4);
    }
    if (!this.createdAt) this.createdAt = new Date().toISOString();
    if (!this.updatedAt) this.updatedAt = new Date().toISOString();
    
    // Safety array initializations to match Mongoose schema defaults
    if (this._collection === 'users') {
      if (!this.notifications) this.notifications = [];
    } else if (this._collection === 'documents') {
      if (!this.collaborators) this.collaborators = [];
      if (!this.versionHistory) this.versionHistory = [];
    }
  }

  async save() {
    const db = readDb();
    const list = db[this._collection];
    const idx = list.findIndex(item => item._id === this._id);
    
    this.updatedAt = new Date().toISOString();
    
    const saveData = { ...this };
    delete saveData._collection;

    if (idx > -1) {
      list[idx] = saveData;
    } else {
      list.push(saveData);
    }
    writeDb(db);
    return this;
  }

  toObject() {
    const copy = { ...this };
    delete copy._collection;
    return copy;
  }

  toJSON() {
    return this.toObject();
  }
}

// 2. Query Chain for populates and sorts
class QueryChain {
  constructor(collectionName, results) {
    this._collection = collectionName;
    this.results = results;
    this.isSingle = false;
  }

  populate(pathStr) {
    const db = readDb();
    this.results = this.results.map(item => {
      const copy = { ...item };
      
      if (pathStr.includes('owner') && copy.owner) {
        const ownerId = typeof copy.owner === 'object' ? copy.owner._id || copy.owner : copy.owner;
        const owner = db.users.find(u => u._id === ownerId.toString());
        if (owner) {
          copy.owner = { _id: owner._id, name: owner.name, email: owner.email, avatarUrl: owner.avatarUrl, color: owner.color };
        }
      }
      
      if (pathStr.includes('collaborators.user') && copy.collaborators) {
        copy.collaborators = copy.collaborators.map(collab => {
          const collabCopy = { ...collab };
          const userId = typeof collab.user === 'object' ? collab.user._id || collab.user : collab.user;
          const u = db.users.find(usr => usr._id === userId.toString());
          if (u) {
            collabCopy.user = { _id: u._id, name: u.name, email: u.email, avatarUrl: u.avatarUrl, color: u.color };
          }
          return collabCopy;
        });
      }
      return copy;
    });
    return this;
  }

  sort(sortObj) {
    if (sortObj.updatedAt) {
      this.results.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    }
    return this;
  }

  async then(onfulfilled) {
    const instances = this.results.map(item => new MockModelInstance(this._collection, item));
    const finalResult = this.isSingle ? (instances[0] || null) : instances;
    return Promise.resolve(finalResult).then(onfulfilled);
  }
}

// 3. Mock Static Database Operations
class MockModel {
  constructor(collectionName) {
    this._collection = collectionName;
  }

  async findOne(query) {
    const db = readDb();
    const list = db[this._collection];
    
    const found = list.find(item => {
      return Object.entries(query).every(([key, value]) => {
        if (key === 'email' && item.email) {
          return item.email.toLowerCase() === value.toLowerCase();
        }
        return item[key] === value;
      });
    });
    
    return found ? new MockModelInstance(this._collection, found) : null;
  }

  findById(id) {
    const db = readDb();
    const list = db[this._collection];
    const found = list.find(item => item._id === id.toString());
    const chain = new QueryChain(this._collection, found ? [found] : []);
    chain.isSingle = true;
    return chain;
  }

  find(query = {}) {
    const db = readDb();
    let list = db[this._collection];

    // Handle standard $or query
    if (query.$or) {
      list = list.filter(item => {
        return query.$or.some(subQuery => {
          if (subQuery.owner) {
            return item.owner.toString() === subQuery.owner.toString();
          }
          if (subQuery['collaborators.user']) {
            return item.collaborators && item.collaborators.some(
              c => c.user.toString() === subQuery['collaborators.user'].toString()
            );
          }
          return false;
        });
      });
    }

    return new QueryChain(this._collection, list);
  }

  async findByIdAndDelete(id) {
    const db = readDb();
    const list = db[this._collection];
    const idx = list.findIndex(item => item._id === id.toString());
    if (idx > -1) {
      const removed = list.splice(idx, 1)[0];
      writeDb(db);
      return new MockModelInstance(this._collection, removed);
    }
    return null;
  }
}

// 4. Factory getter that decides between Mongoose and Mock database
export function getModel(name, schema) {
  const useMock = global.useMockDb === true;
  
  if (useMock) {
    if (!global.mockModels) global.mockModels = {};
    const colName = name === 'User' ? 'users' : 'documents';
    if (!global.mockModels[name]) {
      global.mockModels[name] = new MockModel(colName);
    }
    return global.mockModels[name];
  }
  
  return mongoose.models[name] || mongoose.model(name, schema);
}

// Mongoose Connection caching with automatic Mock Fallback
let cached = global.mongoose;
if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

async function dbConnect() {
  if (global.useMockDb) {
    return null;
  }

  if (cached.conn) {
    return cached.conn;
  }

  // Detect placeholder/broken database URIs
  const isPlaceholder = MONGODB_URI.includes('some_pusher') || 
                        MONGODB_URI.includes('readynest-collab.a2v1q.mongodb.net') ||
                        MONGODB_URI === 'mongodb://127.0.0.1:27017/readynest-collab';

  if (!cached.promise) {
    if (isPlaceholder) {
      console.log('MongoDB URI is placeholder. Activating Local File Database fallback (collab_db.json)...');
      global.useMockDb = true;
      return null;
    }

    const opts = { bufferCommands: false };

    console.log('Connecting to MongoDB Atlas...');
    cached.promise = mongoose.connect(MONGODB_URI, opts).then((mongooseInstance) => {
      console.log('MongoDB Connected successfully');
      return mongooseInstance;
    }).catch(err => {
      console.error('MongoDB Connection Error:', err.message);
      console.log('Activating Local File Database fallback (collab_db.json) to keep app running...');
      global.useMockDb = true;
      cached.promise = null;
      return null;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    global.useMockDb = true;
    return null;
  }

  return cached.conn;
}

export default dbConnect;
