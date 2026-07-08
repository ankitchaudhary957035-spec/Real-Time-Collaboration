import dbConnect from '@/lib/db';
import Document from '@/models/Document';
import { verifyUser } from '@/lib/auth';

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

export async function GET(request, context) {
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

    const role = getDocumentAccessRole(doc, userId);
    if (!role) {
      return Response.json({ message: 'Access denied' }, { status: 403 });
    }

    const history = doc.versionHistory.sort((a, b) => b.version - a.version);
    return Response.json(history);
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
