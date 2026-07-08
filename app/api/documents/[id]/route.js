import dbConnect from '@/lib/db';
import Document from '@/models/Document';
import User from '@/models/User';
import { verifyUser } from '@/lib/auth';

const getDocumentAccessRole = (document, userId) => {
  if (!document) return null;
  if (!userId || userId === 'guest') return 'editor';
  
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
  
  return 'editor'; // default to editor for public link sharing
};

// 1. Get document details
export async function GET(request, context) {
  try {
    await dbConnect();
    const params = await context.params;
    const { id } = params;

    const userId = verifyUser(request) || 'guest';

    const doc = await Document.findById(id)
      .populate('owner', 'name email avatarUrl color')
      .populate('collaborators.user', 'name email avatarUrl color');
      
    if (!doc) {
      return Response.json({ message: 'Document not found' }, { status: 404 });
    }

    const role = getDocumentAccessRole(doc, userId);
    if (!role) {
      return Response.json({ message: 'Access denied' }, { status: 403 });
    }

    const docObj = doc.toObject();
    docObj.myRole = role;

    return Response.json(docObj);
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}

// 2. Update document content/title (Auto-Save endpoint)
export async function PUT(request, context) {
  try {
    await dbConnect();
    const params = await context.params;
    const { id } = params;
    
    const userId = verifyUser(request) || 'guest';

    const { title, content, updateHistory } = await request.json();
    const doc = await Document.findById(id);

    if (!doc) {
      return Response.json({ message: 'Document not found' }, { status: 404 });
    }

    const role = getDocumentAccessRole(doc, userId);
    if (role !== 'owner' && role !== 'editor') {
      return Response.json({ message: 'Access denied: Viewers cannot edit documents' }, { status: 403 });
    }

    if (title !== undefined) doc.title = title;
    if (content !== undefined) doc.content = content;

    // Save revision history snapshot periodically
    if (updateHistory) {
      const editor = await User.findById(userId);
      doc.currentVersion += 1;
      doc.versionHistory.push({
        version: doc.currentVersion,
        content: doc.content,
        title: doc.title,
        updatedBy: userId,
        updatedByName: editor ? editor.name : 'Collaborator',
        updatedAt: new Date()
      });
    }

    await doc.save();
    return Response.json(doc);
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}

// 3. Delete document
export async function DELETE(request, context) {
  try {
    await dbConnect();
    const params = await context.params;
    const { id } = params;

    const userId = verifyUser(request);
    if (!userId) {
      return Response.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const doc = await Document.findById(id);
    if (!doc) {
      return Response.json({ message: 'Document not found' }, { status: 404 });
    }

    if (doc.owner.toString() !== userId.toString()) {
      return Response.json({ message: 'Access denied: Only owners can delete documents' }, { status: 403 });
    }

    await Document.findByIdAndDelete(id);
    return Response.json({ message: 'Document deleted successfully' });
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
