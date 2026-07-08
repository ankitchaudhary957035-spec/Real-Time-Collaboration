'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Pusher from 'pusher-js';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const router = useRouter();

  const BACKEND_URL = '';

  useEffect(() => {
    // Check if token exists in localStorage on mount
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (storedToken && storedUser) {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
      // Verify token with backend
      fetchUserProfile(storedToken);
    } else {
      setLoading(false);
    }
  }, []);

  // Fetch notifications and subscribe to real-time alerts via Pusher/polling fallback
  useEffect(() => {
    if (!token || !user) return;

    fetchNotifications();

    const PUSHER_KEY = process.env.NEXT_PUBLIC_PUSHER_KEY || 'some_pusher_key_xyz';
    const PUSHER_CLUSTER = process.env.NEXT_PUBLIC_PUSHER_CLUSTER || 'ap2';
    const isPusherPlaceholder = PUSHER_KEY === 'some_pusher_key_xyz' || PUSHER_KEY === '';

    let pollingInterval;

    if (isPusherPlaceholder) {
      console.log('Pusher keys are placeholders. Activating notification polling...');
      pollingInterval = setInterval(fetchNotifications, 5000);
    } else {
      try {
        const pusher = new Pusher(PUSHER_KEY, {
          cluster: PUSHER_CLUSTER,
          authEndpoint: '/api/pusher/auth',
          auth: {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        });

        const channelName = `private-user-${user._id}`;
        const channel = pusher.subscribe(channelName);

        channel.bind('notification-receive', (newNotification) => {
          console.log('Real-time notification received via Pusher:', newNotification);
          setNotifications(prev => [newNotification, ...prev]);
        });

        pusher.connection.bind('state_change', (states) => {
          if (states.current === 'failed') {
            console.log('Pusher connection failed. Falling back to notification polling...');
            if (!pollingInterval) {
              pollingInterval = setInterval(fetchNotifications, 5000);
            }
          }
        });

        return () => {
          pusher.unsubscribe(channelName);
          pusher.disconnect();
          if (pollingInterval) clearInterval(pollingInterval);
        };
      } catch (e) {
        console.warn('Pusher notification init error, falling back to polling:', e);
        pollingInterval = setInterval(fetchNotifications, 5000);
      }
    }

    return () => {
      if (pollingInterval) clearInterval(pollingInterval);
    };
  }, [token, user]);

  const fetchUserProfile = async (authToken) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${authToken}`
        }
      });

      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));
      } else {
        // Token expired or invalid
        logout();
      }
    } catch (error) {
      console.error('Error fetching user profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchNotifications = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/auth/notifications`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setNotifications(data);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  const markNotificationsAsRead = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/auth/notifications/read`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setNotifications(data.notifications || []);
      }
    } catch (error) {
      console.error('Error marking notifications as read:', error);
    }
  };

  const login = async (email, password) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || 'Login failed');
      }

      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      router.push('/dashboard');
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const register = async (name, email, password) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name, email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || 'Registration failed');
      }

      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      router.push('/dashboard');
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setNotifications([]);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        notifications,
        login,
        register,
        logout,
        fetchNotifications,
        markNotificationsAsRead,
        backendUrl: BACKEND_URL
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
