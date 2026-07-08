import dbConnect from '@/lib/db';
import Document from '@/models/Document';
import User from '@/models/User';
import { verifyUser } from '@/lib/auth';
import { pusher } from '@/lib/pusher';

const getDocumentAccessRole = (document, userId) => {
  if (document.owner.toString() === userId.toString()) {
    return 'owner';
  }
  const collaborator = document.collaborators.find(collab => collab.user.toString() === userId.toString());
  if (collaborator) {
    return collaborator.role;
  }
  return null;
};

export async function POST(request, context) {
  try {
    await dbConnect();
    const params = await context.params;
    const { id } = params;

    const userId = verifyUser(request);
    if (!userId) {
      return Response.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { version } = await request.json();
    const doc = await Document.findById(id);

    if (!doc) {
      return Response.json({ message: 'Document not found' }, { status: 404 });
    }

    const role = getDocumentAccessRole(doc, userId);
    if (role !== 'owner' && role !== 'editor') {
      return Response.json({ message: 'Access denied: You do not have edit permission' }, { status: 403 });
    }

    const targetVersion = doc.versionHistory.find(v => v.version === version);
    if (!targetVersion) {
      return Response.json({ message: `Version ${version} not found` }, { status: 404 });
    }

    // Set new content and title
    doc.content = targetVersion.content;
    doc.title = targetVersion.title;

    // Create a new version log for this restore
    const restorer = await User.findById(userId);
    doc.currentVersion += 1;
    doc.versionHistory.push({
      version: doc.currentVersion,
      content: doc.content,
      title: doc.title,
      updatedBy: userId,
      updatedByName: `${restorer ? restorer.name : 'Collaborator'} (Restored v${version})`,
      updatedAt: new Date()
    });

    await doc.save();

    // Trigger Pusher broadcast so all clients instantly sync to the restored version
    try {
      await pusher.trigger(`presence-document-${id}`, 'document-restore', {
        content: doc.content,
        title: doc.title,
        version: doc.currentVersion,
        updatedByName: restorer ? restorer.name : 'Collaborator'
      });
    } catch (err) {
      console.error('Failed to trigger Pusher restore broadcast:', err.message);
    }

    return Response.json({
      message: `Document successfully restored to version ${version}`,
      document: doc
    });
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
