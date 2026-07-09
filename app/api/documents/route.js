import dbConnect from '@/lib/db';
import Document from '@/models/Document';
import User from '@/models/User';
import { verifyUser, verifyUserFull } from '@/lib/auth';

const getDocumentAccessRole = (document, userId) => {
  if (!document || !userId) return null;
  
  const ownerId = document.owner._id ? document.owner._id : document.owner;
  if (ownerId.toString() === userId.toString()) {
    return 'owner';
  }
  
  const collaborator = document.collaborators.find(collab => {
    const collabUserId = collab.user._id ? collab.user._id : collab.user;
    return collabUserId.toString() === userId.toString();
  });
  
  if (collaborator) {
    return collaborator.role; // 'editor' or 'viewer'
  }
  
  return null; // No access
};

// 1. Get all accessible documents
export async function GET(request) {
  try {
    await dbConnect();
    const userId = verifyUser(request);

    if (!userId) {
      return Response.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const documents = await Document.find({
      $or: [
        { owner: userId },
        { 'collaborators.user': userId }
      ]
    })
    .populate('owner', 'name email avatarUrl color')
    .populate('collaborators.user', 'name email avatarUrl color')
    .sort({ updatedAt: -1 });

    const formattedDocs = documents.map(doc => {
      const docObj = doc.toObject();
      docObj.myRole = getDocumentAccessRole(doc, userId);
      return docObj;
    });

    return Response.json(formattedDocs);
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}

// 2. Create a new document
export async function POST(request) {
  try {
    await dbConnect();
    const decoded = verifyUserFull(request);

    if (!decoded) {
      return Response.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const userId = decoded.id;
    const { title, content } = await request.json();

    // Safe fallback name for version history in serverless contexts
    let creatorName = decoded.name || 'Collaborator';
    try {
      const creator = await User.findById(userId);
      if (creator) {
        creatorName = creator.name;
      }
    } catch (e) {}

    const newDoc = new Document({
      title: title || 'Untitled Document',
      content: content || '',
      owner: userId,
      collaborators: [],
      versionHistory: [{
        version: 1,
        content: content || '',
        title: title || 'Untitled Document',
        updatedBy: userId,
        updatedByName: creatorName,
        updatedAt: new Date()
      }]
    });

    const savedDoc = await newDoc.save();
    return Response.json(savedDoc);
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
