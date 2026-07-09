import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'readynest_collab_super_secret_key_123!';

// 1. Returns just the user ID (compatibility helper)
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

    // Allow guest tokens to bypass JWT verification
    if (token.startsWith('guest_token_')) {
      return token.replace('guest_token_', '');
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

// 2. Returns the full decoded token payload (stateless user details)
export function verifyUserFull(request) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return null;
    }

    const token = authHeader.replace('Bearer ', '');
    if (!token) {
      return null;
    }

    // Guest token fallback
    if (token.startsWith('guest_token_')) {
      const guestId = token.replace('guest_token_', '');
      return {
        id: guestId,
        name: 'Guest User',
        email: 'guest@realtime.com',
        color: '#10B981',
        isGuest: true
      };
    }

    const verified = jwt.verify(token, JWT_SECRET);
    if (!verified) {
      return null;
    }

    return {
      id: verified.id,
      name: verified.name || 'Collaborator',
      email: verified.email || '',
      color: verified.color || '#3B82F6',
      avatarUrl: verified.avatarUrl || ''
    };
  } catch (err) {
    console.error('JWT Full Verification Error:', err.message);
    return null;
  }
}
