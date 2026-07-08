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
    return collaborator.role;
  }
  return 'editor'; // default to editor for public link sharing
};

// Global in-memory presence cache for local/serverless fallback polling
// Structure: { [docId]: { [userId]: { id, name, color, status, range, lastSeen } } }
if (!global.activePresence) {
  global.activePresence = {};
}

// Polling GET: updates self presence and fetches current document state + other users' cursors
export async function POST(request, context) {
  try {
    await dbConnect();
    const params = await context.params;
    const { id } = params;

    const payload = await request.json();
    const { 
      userName, 
      userColor, 
      status, 
      range, 
      content, 
      title,
      guestUserId
    } = payload;

    let userId = verifyUser(request);
    if (!userId) {
      userId = guestUserId || 'guest_unknown';
    }

    const doc = await Document.findById(id);
    if (!doc) {
      return Response.json({ message: 'Document not found' }, { status: 404 });
    }

    const role = getDocumentAccessRole(doc, userId);
    if (!role) {
      return Response.json({ message: 'Access denied' }, { status: 403 });
    }

    const canEdit = role === 'owner' || role === 'editor';

    // 1. If editor provides content edits, update the document
    let docChanged = false;
    if (canEdit) {
      if (content !== undefined && doc.content !== content) {
        doc.content = content;
        docChanged = true;
      }
      if (title !== undefined && doc.title !== title) {
        doc.title = title;
        docChanged = true;
      }
      if (docChanged) {
        await doc.save();
      }
    }

    // 2. Track self presence/cursor in memory
    if (!global.activePresence[id]) {
      global.activePresence[id] = {};
    }

    global.activePresence[id][userId] = {
      socketId: userId, // client binds socketId to userId in mock polling mode
      id: userId,
      name: userName,
      avatarUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(userName)}`,
      color: userColor,
      status: status || 'viewing',
      range: range || null,
      lastSeen: Date.now()
    };

    // 3. Clean up stale users who haven't polled in the last 4 seconds
    const now = Date.now();
    const active = [];
    
    Object.entries(global.activePresence[id]).forEach(([memberId, memberData]) => {
      if (now - memberData.lastSeen < 4000) {
        active.push(memberData);
      } else {
        delete global.activePresence[id][memberId];
      }
    });

    // 4. Return current document state & list of active user cursors
    return Response.json({
      title: doc.title,
      content: doc.content,
      updatedAt: doc.updatedAt,
      activeUsers: active
    });

  } catch (err) {
    console.error('Polling API Error:', err.message);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
