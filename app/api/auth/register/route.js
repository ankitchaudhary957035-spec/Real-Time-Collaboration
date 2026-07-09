import dbConnect from '@/lib/db';
import User from '@/models/User';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export async function POST(request) {
  try {
    await dbConnect();
    const { name, email, password } = await request.json();

    if (!name || !email || !password) {
      return Response.json({ message: 'Please enter all fields' }, { status: 400 });
    }

    if (password.length < 6) {
      return Response.json({ message: 'Password must be at least 6 characters' }, { status: 400 });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return Response.json({ message: 'An account with this email already exists' }, { status: 400 });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create avatar URL (using initials API)
    const avatarUrl = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}&backgroundColor=03fa6e,03e8fc,0352fc,a103fc,fc0390,fc0303,fcd303,5efc03`;

    // Save user
    const newUser = new User({
      name,
      email,
      password: hashedPassword,
      avatarUrl
    });

    const savedUser = await newUser.save();

    // Create JWT Token
    const jwtSecret = process.env.JWT_SECRET || 'readynest_collab_super_secret_key_123!';
    const token = jwt.sign(
      { 
        id: savedUser._id, 
        name: savedUser.name, 
        email: savedUser.email, 
        color: savedUser.color, 
        avatarUrl: savedUser.avatarUrl 
      }, 
      jwtSecret, 
      { expiresIn: '7d' }
    );

    return Response.json({
      token,
      user: savedUser
    });
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
