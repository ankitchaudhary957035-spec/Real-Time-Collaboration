import dbConnect from '@/lib/db';
import User from '@/models/User';
import { verifyUser } from '@/lib/auth';
import { pusher } from '@/lib/pusher';

export async function POST(request) {
  try {
    await dbConnect();
    
    // Authenticate user
    const userId = verifyUser(request);
    if (!userId) {
      return Response.json({ message: 'Unauthorized' }, { status: 401 });
    }

    // Read form-urlencoded body (default format sent by pusher-js client)
    let socketId, channelName;
    try {
      const contentType = request.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const json = await request.json();
        socketId = json.socket_id;
        channelName = json.channel_name;
      } else {
        const formData = await request.formData();
        socketId = formData.get('socket_id');
        channelName = formData.get('channel_name');
      }
    } catch (e) {
      return Response.json({ message: 'Invalid payload' }, { status: 400 });
    }

    if (!socketId || !channelName) {
      return Response.json({ message: 'Missing socket_id or channel_name' }, { status: 400 });
    }

    // Fetch user details for presence channel information
    const user = await User.findById(userId);
    if (!user) {
      return Response.json({ message: 'User not found' }, { status: 404 });
    }

    let authResponse;
    if (channelName.startsWith('presence-')) {
      // Presence channels require user data
      const presenceData = {
        user_id: user._id.toString(),
        user_info: {
          name: user.name,
          avatarUrl: user.avatarUrl,
          color: user.color
        }
      };
      authResponse = pusher.authorizeChannel(socketId, channelName, presenceData);
    } else {
      // Private channels do not require user metadata
      authResponse = pusher.authorizeChannel(socketId, channelName);
    }

    return Response.json(authResponse);
  } catch (err) {
    console.error('Pusher auth endpoint error:', err.message);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
