import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Cookies from 'js-cookie';
import api from '../services/api';

const COOKIE_TOKEN = 'authToken';
const COOKIE_USER = 'authUser';
const COOKIE_OPTIONS = { expires: 7, sameSite: 'strict' };

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// Decode Google JWT credential payload without external library
const decodeGoogleCredential = (credential) => {
  const base64Url = credential.split('.')[1];
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(window.atob(base64));
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // Verify existing token on mount
  useEffect(() => {
    const initAuth = async () => {
      const token = Cookies.get(COOKIE_TOKEN);
      const storedUser = Cookies.get(COOKIE_USER);

      if (token && storedUser) {
        try {
          const response = await api.get('/auth/me');
          if (response.data.success) {
            setUser(response.data.data.user);
            setIsAuthenticated(true);
          } else {
            Cookies.remove(COOKIE_TOKEN);
            Cookies.remove(COOKIE_USER);
          }
        } catch (error) {
          console.error('Auth verification failed:', error);
          Cookies.remove(COOKIE_TOKEN);
          Cookies.remove(COOKIE_USER);
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  // Store token + user in cookies and update state
  const login = useCallback((token, userData) => {
    Cookies.set(COOKIE_TOKEN, token, COOKIE_OPTIONS);
    Cookies.set(COOKIE_USER, JSON.stringify(userData), COOKIE_OPTIONS);
    setUser(userData);
    setIsAuthenticated(true);
  }, []);

  // Clear cookies and redirect to login
  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch (_) {
      // Ignore logout endpoint errors
    }
    Cookies.remove(COOKIE_TOKEN);
    Cookies.remove(COOKIE_USER);
    setUser(null);
    setIsAuthenticated(false);
    navigate('/login');
  }, [navigate]);

  // Email/password login
  const loginWithEmail = useCallback(
    async (email, password) => {
      const response = await api.post('/auth/login', { email, password });
      const { token, user: userData } = response.data.data;
      login(token, userData);
      return userData;
    },
    [login]
  );

  // Email/password registration
  const registerWithEmail = useCallback(
    async (email, password, displayName) => {
      const response = await api.post('/auth/register', { email, password, displayName });
      const { token, user: userData } = response.data.data;
      login(token, userData);
      return userData;
    },
    [login]
  );

  // Google OAuth via @react-oauth/google credential
  const loginWithGoogle = useCallback(
    async (credentialResponse) => {
      const decoded = decodeGoogleCredential(credentialResponse.credential);
      const payload = {
        googleId: decoded.sub,
        email: decoded.email,
        displayName: decoded.name,
        firstName: decoded.given_name || '',
        lastName: decoded.family_name || '',
        profilePicture: decoded.picture || '',
      };
      const response = await api.post('/auth/google', payload);
      const { token, user: userData } = response.data.data;
      login(token, userData);
      return userData;
    },
    [login]
  );

  const value = {
    user,
    isAuthenticated,
    loading,
    login,
    logout,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
