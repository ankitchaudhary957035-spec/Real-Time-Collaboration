import dbConnect from '@/lib/db';
import Document from '@/models/Document';
import User from '@/models/User';
import { verifyUser } from '@/lib/auth';
import { pusher } from '@/lib/pusher';

export async function POST(request, context) {
  try {
    await dbConnect();
    const params = await context.params;
    const { id } = params;

    const userId = verifyUser(request);
    if (!userId) {
      return Response.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { email, role } = await request.json();

    if (!email || !role) {
      return Response.json({ message: 'Please provide email and role' }, { status: 400 });
    }

    const doc = await Document.findById(id);
    if (!doc) {
      return Response.json({ message: 'Document not found' }, { status: 404 });
    }

    // Verify user is owner
    if (doc.owner.toString() !== userId.toString()) {
      return Response.json({ message: 'Access denied: Only owners can share documents' }, { status: 403 });
    }

    // Find the target user
    const targetUser = await User.findOne({ email: email.toLowerCase() });
    if (!targetUser) {
      return Response.json({ message: `User with email ${email} not found` }, { status: 404 });
    }

    if (targetUser._id.toString() === userId.toString()) {
      return Response.json({ message: 'You are already the owner of this document' }, { status: 400 });
    }

    // Add or update collaborator
    const existingIndex = doc.collaborators.findIndex(
      collab => collab.user.toString() === targetUser._id.toString()
    );

    if (existingIndex > -1) {
      doc.collaborators[existingIndex].role = role;
    } else {
      doc.collaborators.push({
        user: targetUser._id,
        email: targetUser.email,
        role: role
      });
    }

    await doc.save();

    // Create and save notification
    const sender = await User.findById(userId);
    const notification = {
      type: 'share',
      senderName: sender ? sender.name : 'Collaborator',
      documentId: doc._id,
      documentTitle: doc.title,
      message: `shared a document with you as a ${role}.`,
      read: false,
      createdAt: new Date()
    };

    targetUser.notifications.push(notification);
    await targetUser.save();

    // Trigger Pusher notification event to the target user
    try {
      await pusher.trigger(`private-user-${targetUser._id}`, 'notification-receive', {
        ...notification,
        _id: targetUser.notifications[targetUser.notifications.length - 1]._id
      });
      console.log(`Real-time sharing notification pushed to user ${targetUser._id}`);
    } catch (err) {
      console.error('Failed to trigger Pusher share alert:', err.message);
    }

    const updatedDoc = await Document.findById(id)
      .populate('owner', 'name email avatarUrl color')
      .populate('collaborators.user', 'name email avatarUrl color');

    return Response.json({
      message: `Document successfully shared with ${targetUser.name}`,
      document: updatedDoc
    });
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
