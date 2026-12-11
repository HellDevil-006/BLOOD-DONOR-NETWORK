'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AuthTokens, AuthUser } from '@blood-donor/shared';
import { apiFetch, clearAuthSession, getStoredTokens, saveAuthSession } from './api';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  setSession: (tokens: AuthTokens) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setIsLoading(false);
      return;
    }

    apiFetch<AuthUser>('/auth/me')
      .then((me) => setUser(me))
      .catch(() => {
        clearAuthSession();
        setUser(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const setSession = useCallback((tokens: AuthTokens) => {
    saveAuthSession(tokens);
    setUser(tokens.user);
  }, []);

  const logout = useCallback(() => {
    clearAuthSession();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, setSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
