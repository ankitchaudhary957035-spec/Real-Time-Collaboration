import Pusher from 'pusher';

const PUSHER_APP_ID = process.env.PUSHER_APP_ID || '1234567';
const NEXT_PUBLIC_PUSHER_KEY = process.env.NEXT_PUBLIC_PUSHER_KEY || 'some_pusher_key_xyz';
const PUSHER_SECRET = process.env.PUSHER_SECRET || 'some_pusher_secret_abc';
const NEXT_PUBLIC_PUSHER_CLUSTER = process.env.NEXT_PUBLIC_PUSHER_CLUSTER || 'ap2';

export const pusher = new Pusher({
  appId: PUSHER_APP_ID,
  key: NEXT_PUBLIC_PUSHER_KEY,
  secret: PUSHER_SECRET,
  cluster: NEXT_PUBLIC_PUSHER_CLUSTER,
  useTLS: true
});
