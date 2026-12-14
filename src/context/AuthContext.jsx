import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { flushSync } from 'react-dom';
import { authAPI } from '../api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [estate, setEstate] = useState(null);
  const [loading, setLoading] = useState(true);

  // Only a real "no" (401/403) signs you out. If the API is restarting or
  // the network blips, try again a few times instead of dropping the session.
  const fetchMe = useCallback(async (attempt = 0) => {
    try {
      const { data } = await authAPI.getMe();
      setUser(data.data);
      setLoading(false);
    } catch (err) {
      const status = err?.response?.status;
      if ((status === 401 || status === 403) || attempt >= 4) {
        if (status === 401 || status === 403) {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
        }
        setUser(null);
        setLoading(false);
        return;
      }
      setTimeout(() => fetchMe(attempt + 1), 1500 * (attempt + 1));
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('accessToken') || localStorage.getItem('refreshToken');
    if (token) {
      fetchMe();
    } else {
      setLoading(false);
    }
  }, [fetchMe]);

  useEffect(() => {
    const handleExpiry = () => {
      setUser(null);
      setEstate(null);
    };
    window.addEventListener('auth:expired', handleExpiry);
    return () => window.removeEventListener('auth:expired', handleExpiry);
  }, []);

  const login = async (email, password) => {
    const { data } = await authAPI.login({ email, password });
    const { user: u, accessToken, refreshToken, estate: e } = data.data;
    localStorage.setItem('accessToken', accessToken);
    if (refreshToken) localStorage.setItem('refreshToken', refreshToken);
    flushSync(() => {
      setUser(u);
      setEstate(e);
    });
    return u;
  };

  const logout = async () => {
    await authAPI.logout(localStorage.getItem('refreshToken')).catch(() => {});
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setUser(null);
    setEstate(null);
  };

  const register = async (formData) => {
    const { data } = await authAPI.register(formData);
    const { user: u, accessToken, refreshToken } = data.data;
    localStorage.setItem('accessToken', accessToken);
    if (refreshToken) localStorage.setItem('refreshToken', refreshToken);
    setUser(u);
    return u;
  };

  return (
    <AuthContext.Provider value={{ user, estate, loading, login, logout, register, fetchMe }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
};
