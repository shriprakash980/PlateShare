/**
 * PlateShare - Global Authentication Context
 * 
 * DESIGN DECISION:
 * Centralizing authentication state in React Context ensures:
 * 1. Immediate reactivity across UI when a user logs in, switches roles, or logs out.
 * 2. Automatic token persistence in localStorage with on-mount profile verification.
 * 3. Role-based redirection helper (e.g. redirecting a Provider directly to /provider).
 */

import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('plateshare_token') || null);
  const [loading, setLoading] = useState(true);

  // Synchronize authentication status with backend on boot
  useEffect(() => {
    const fetchMe = async () => {
      const storedToken = localStorage.getItem('plateshare_token');
      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        const res = await fetch('/api/v1/auth/me', {
          headers: {
            Authorization: `Bearer ${storedToken}`,
            'Content-Type': 'application/json'
          }
        });
        const data = await res.json();

        if (res.ok && data.success) {
          setUser(data.data.user);
          setProfile(data.data.profile);
          setToken(storedToken);
        } else {
          // Token is expired or invalid
          localStorage.removeItem('plateshare_token');
          setUser(null);
          setProfile(null);
          setToken(null);
        }
      } catch (err) {
        console.error('Error verifying auth token:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchMe();
  }, []);

  const login = async (email, password) => {
    const res = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const body = await res.json();
    if (!res.ok || !body.success) {
      throw new Error(body.message || 'Login failed. Please check your credentials.');
    }

    const { user: userData, profile: profileData, token: newToken } = body.data;
    localStorage.setItem('plateshare_token', newToken);
    setToken(newToken);
    setUser(userData);
    setProfile(profileData);

    return userData;
  };

  const register = async (formData) => {
    const res = await fetch('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });

    const body = await res.json();
    if (!res.ok || !body.success) {
      const detail = body.errors?.map(e => e.message).join(', ');
      throw new Error(detail || body.message || 'Registration failed');
    }

    const { user: userData, profile: profileData, token: newToken } = body.data;
    localStorage.setItem('plateshare_token', newToken);
    setToken(newToken);
    setUser(userData);
    setProfile(profileData);

    return userData;
  };

  const logout = async () => {
    try {
      if (token) {
        await fetch('/api/v1/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        });
      }
    } catch (err) {
      console.warn('Logout network notice:', err);
    } finally {
      localStorage.removeItem('plateshare_token');
      setToken(null);
      setUser(null);
      setProfile(null);
    }
  };

  const getRoleDashboardRoute = (role) => {
    switch (role) {
      case 'PROVIDER': return '/provider';
      case 'NGO': return '/ngo';
      case 'ADMIN': return '/admin';
      case 'CONSUMER':
      default: return '/consumer';
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        token,
        loading,
        isAuthenticated: !!user,
        role: user?.role,
        login,
        register,
        logout,
        getRoleDashboardRoute
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
