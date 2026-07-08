import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'readynest_collab_super_secret_key_123!';

export function verifyUser(request) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return null;
    }

    const token = authHeader.replace('Bearer ', '');
    if (!token) {
      return null;
    }

    const verified = jwt.verify(token, JWT_SECRET);
    if (!verified) {
      return null;
    }

    return verified.id; // Returns user ID
  } catch (err) {
    console.error('JWT Verification Error:', err.message);
    return null;
  }
}
