import dbConnect from '@/lib/db';
import User from '@/models/User';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export async function POST(request) {
  try {
    await dbConnect();
    const { email, password } = await request.json();

    if (!email || !password) {
      return Response.json({ message: 'Please enter all fields' }, { status: 400 });
    }

    // Check if user exists
    const user = await User.findOne({ email });
    if (!user) {
      return Response.json({ message: 'No account with this email has been registered' }, { status: 400 });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return Response.json({ message: 'Invalid credentials' }, { status: 400 });
    }

    // Create JWT Token
    const jwtSecret = process.env.JWT_SECRET || 'readynest_collab_super_secret_key_123!';
    const token = jwt.sign(
      { 
        id: user._id, 
        name: user.name, 
        email: user.email, 
        color: user.color, 
        avatarUrl: user.avatarUrl 
      }, 
      jwtSecret, 
      { expiresIn: '7d' }
    );

    return Response.json({
      token,
      user
    });
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
