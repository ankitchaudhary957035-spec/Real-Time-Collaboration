import dbConnect from '@/lib/db';
import User from '@/models/User';
import { verifyUser } from '@/lib/auth';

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

    return Response.json(user);
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
