import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import api from '@/api/client';

const AuthContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('cc_user') || 'null');
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('cc_token'));
  const [socket, setSocket] = useState(null);
  const [booting, setBooting] = useState(!!localStorage.getItem('cc_token'));

  useEffect(() => {
    if (!token) {
      setBooting(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        localStorage.setItem('cc_user', JSON.stringify(res.data.user));
      })
      .catch(() => logout())
      .finally(() => setBooting(false));
  }, [token]);

  useEffect(() => {
    if (!token || !user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }
    const s = io(SOCKET_URL, { transports: ['websocket', 'polling'] });
    s.on('connect', () => {
      s.emit('join', { userId: user.id, role: user.role });
    });
    setSocket(s);
    return () => s.disconnect();
  }, [token, user?.id, user?.role]);

  function login(nextToken, nextUser) {
    localStorage.setItem('cc_token', nextToken);
    localStorage.setItem('cc_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }

  function logout() {
    localStorage.removeItem('cc_token');
    localStorage.removeItem('cc_user');
    setToken(null);
    setUser(null);
  }

  function refreshUser(partial) {
    setUser((u) => {
      const next = { ...u, ...partial };
      localStorage.setItem('cc_user', JSON.stringify(next));
      return next;
    });
  }

  return (
    <AuthContext.Provider value={{ user, token, socket, booting, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
