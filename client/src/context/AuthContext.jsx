import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchCurrentUser, loginUser, registerUser } from '../api/authApi';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [donorProfile, setDonorProfile] = useState(null);
  const [verificationFeedback, setVerificationFeedback] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('bloodlink_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('bloodlink_token')));

  const refreshUser = useCallback(async () => {
    const activeToken = localStorage.getItem('bloodlink_token');
    if (!activeToken) {
      setUser(null);
      setDonorProfile(null);
      setLoading(false);
      return;
    }

    try {
      const data = await fetchCurrentUser();
      setUser(data.user);
      setDonorProfile(data.donorProfile || null);
    } catch {
      localStorage.removeItem('bloodlink_token');
      setToken(null);
      setUser(null);
      setDonorProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (credentials) => {
    const data = await loginUser(credentials);
    localStorage.setItem('bloodlink_token', data.token);
    setToken(data.token);
    setUser(data.user);
    setDonorProfile(data.donorProfile || null);
    setVerificationFeedback(null);
    return data;
  };

  const register = async (payload) => {
    const data = await registerUser(payload);
    localStorage.setItem('bloodlink_token', data.token);
    setToken(data.token);
    setUser(data.user);
    setDonorProfile(data.donorProfile || null);
    setVerificationFeedback(data.verification || null);
    return data;
  };

  const clearVerificationFeedback = useCallback((channel) => {
    setVerificationFeedback((prev) => {
      if (!prev) return null;
      if (!channel) return null;
      const next = { ...prev };
      delete next[channel];
      return Object.keys(next).length > 0 ? next : null;
    });
  }, []);

  const logout = () => {
    localStorage.removeItem('bloodlink_token');
    setToken(null);
    setUser(null);
    setDonorProfile(null);
    setVerificationFeedback(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        donorProfile,
        setDonorProfile,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        verificationFeedback,
        clearVerificationFeedback,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
