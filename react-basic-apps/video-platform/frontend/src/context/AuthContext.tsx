import React, { createContext, useContext, useEffect, useState } from 'react';
import axios from 'axios';

interface AuthState { token?: string | null; user?: any; }

const AuthContext = createContext<any>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>({ token: localStorage.getItem('token'), user: null });

  useEffect(() => {
    if (state.token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${state.token}`;
      // fetch current user info if needed
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  }, [state.token]);

  const login = async (email: string, password: string) => {
    const res = await axios.post('/api/auth/login', { email, password });
    localStorage.setItem('token', res.data.token);
    setState({ token: res.data.token, user: res.data.user });
  };

  const logout = () => {
    localStorage.removeItem('token');
    setState({ token: null, user: null });
  };

  return <AuthContext.Provider value={{ ...state, login, logout }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
