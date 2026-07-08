import dbConnect from '@/lib/db';
import User from '@/models/User';
import { verifyUser } from '@/lib/auth';

// 1. Get user notifications
export async function GET(request) {
  try {
    await dbConnect();
    const userId = verifyUser(request);
    
    if (!userId) {
      return Response.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const user = await User.findById(userId);
    if (!user) {
      return Response.json({ message: 'User not found' }, { status: 404 });
    }

    const notifications = (user.notifications || []).sort((a, b) => b.createdAt - a.createdAt);
    return Response.json(notifications);
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}

// 2. Mark notifications as read
export async function POST(request) {
  try {
    await dbConnect();
    const userId = verifyUser(request);
    
    if (!userId) {
      return Response.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const user = await User.findById(userId);
    if (!user) {
      return Response.json({ message: 'User not found' }, { status: 404 });
    }

    if (user.notifications) {
      user.notifications.forEach(notification => {
        notification.read = true;
      });
    }

    await user.save();
    return Response.json({ message: 'All notifications marked as read', notifications: user.notifications });
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
