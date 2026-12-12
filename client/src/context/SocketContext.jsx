import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notificationApi';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { token, isAuthenticated } = useAuth();
  const [socket, setSocket] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [liveToast, setLiveToast] = useState(null);
  const [lastRequestEvent, setLastRequestEvent] = useState(null);
  const seenIds = useRef(null);

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const data = await fetchNotifications();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Ignore background fetch errors when logging out
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setSocket((prev) => {
        if (prev) prev.disconnect();
        return null;
      });
      return undefined;
    }

    const socketUrl = import.meta.env.VITE_SOCKET_URL;

    // Vercel (serverless) has no WebSocket server, so when VITE_SOCKET_URL is not set
    // fall back to polling the notifications API every 15 seconds.
    if (!socketUrl) {
      seenIds.current = null;
      const poll = async () => {
        if (document.hidden) return;
        try {
          const data = await fetchNotifications();
          const list = data.notifications || [];
          setNotifications(list);
          setUnreadCount(data.unreadCount || 0);

          if (seenIds.current === null) {
            seenIds.current = new Set(list.map((n) => n._id));
            return;
          }
          const fresh = list.filter((n) => !seenIds.current.has(n._id));
          if (fresh.length) {
            fresh.forEach((n) => seenIds.current.add(n._id));
            const latest = fresh[0];
            setLiveToast(latest);
            setTimeout(() => {
              setLiveToast((current) => (current?._id === latest._id ? null : current));
            }, 6000);
            setLastRequestEvent({ requestId: latest.requestId, receivedAt: Date.now() });
          }
        } catch {
          // ignore transient polling errors
        }
      };
      const timer = setInterval(poll, 15000);
      poll();
      return () => clearInterval(timer);
    }

    const newSocket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    newSocket.on('notification:new', (notification) => {
      setNotifications((prev) => [notification, ...prev]);
      setUnreadCount((prev) => prev + 1);
      setLiveToast(notification);
      setTimeout(() => {
        setLiveToast((current) => (current?._id === notification._id ? null : current));
      }, 6000);
    });

    newSocket.on('request:updated', (payload) => {
      setLastRequestEvent({ ...payload, receivedAt: Date.now() });
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [isAuthenticated, token]);

  const markRead = async (id) => {
    const target = notifications.find((n) => n._id === id);
    await markNotificationRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, readStatus: true } : n))
    );
    if (target && !target.readStatus) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
  };

  const markAllRead = async () => {
    await markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, readStatus: true })));
    setUnreadCount(0);
  };

  const dismissToast = () => setLiveToast(null);

  return (
    <SocketContext.Provider
      value={{
        socket,
        notifications,
        unreadCount,
        liveToast,
        lastRequestEvent,
        refreshNotifications,
        markRead,
        markAllRead,
        dismissToast,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
};
