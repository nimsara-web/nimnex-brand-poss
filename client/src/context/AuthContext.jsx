import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('nimnex_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [welcomePending, setWelcomePending] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('nimnex_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        localStorage.setItem('nimnex_user', JSON.stringify(res.data.user));
      })
      .catch(() => {
        localStorage.removeItem('nimnex_token');
        localStorage.removeItem('nimnex_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (username, password) => {
    const res = await api.post('/auth/login', { username, password });
    localStorage.setItem('nimnex_token', res.data.token);
    localStorage.setItem('nimnex_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    setWelcomePending(true); // ✅ trigger popup
    return res.data.user;
  };

  const registerFirst = async (name, username, password) => {
    const res = await api.post('/auth/register', { name, username, password });
    localStorage.setItem('nimnex_token', res.data.token);
    localStorage.setItem('nimnex_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    setWelcomePending(true); // ✅ trigger popup
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem('nimnex_token');
    localStorage.removeItem('nimnex_user');
    setUser(null);
    setWelcomePending(false);
  };

  const clearWelcome = () => setWelcomePending(false);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, registerFirst, logout, welcomePending, clearWelcome }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
