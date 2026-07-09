import dbConnect from '@/lib/db';
import User from '@/models/User';
import { verifyUserFull } from '@/lib/auth';

export async function GET(request) {
  try {
    await dbConnect();
    const decoded = verifyUserFull(request);
    
    if (!decoded) {
      return Response.json({ message: 'Unauthorized' }, { status: 401 });
    }

    let user = null;
    try {
      user = await User.findById(decoded.id);
    } catch (e) {}

    // Fallback to stateless JWT decoded profile if user record is missing in current lambda container
    if (!user) {
      user = {
        _id: decoded.id,
        name: decoded.name,
        email: decoded.email,
        color: decoded.color || '#3B82F6',
        avatarUrl: decoded.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(decoded.name)}`,
        notifications: [],
        createdAt: new Date().toISOString()
      };
    }

    return Response.json(user);
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
