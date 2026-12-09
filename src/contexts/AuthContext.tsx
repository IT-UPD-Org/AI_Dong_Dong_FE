import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { authApi } from '../api/auth.api';
import { getStoredToken, removeStoredToken } from '../api/client';
import type { User } from '../api/types';
import { cancelIdentifyUser, identifyUser } from '../lib/analytics';
import { clearAllRequestCaches } from '../lib/requestCache';
import { setSentryUser } from '../lib/sentry';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  devLogin: (email: string, name: string) => Promise<User>;
  passwordLogin: (email: string, password: string) => Promise<User>;
  microsoftLogin: (code: string, codeVerifier: string, nonce: string, redirectUri: string) => Promise<User>;
  refreshUser: () => Promise<void>;
  setUser: (user: User) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // Without a stored token there is nothing to verify, so auth is ready at once.
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()));
  const trackedUserId = useRef<string | null>(null);

  // Tie error reports and analytics to the signed-in account. Sentry (self-hosted
  // Rustrak) gets the name and email so events show who hit them; analytics only
  // gets the opaque ID and role.
  useEffect(() => {
    if (!user) {
      cancelIdentifyUser();
      setSentryUser(null);
      trackedUserId.current = null;
      return;
    }

    setSentryUser({ id: user.id, username: user.display_name, email: user.email });

    if (trackedUserId.current !== user.id) {
      trackedUserId.current = user.id;
      identifyUser(user.id, { role: user.role });
    }
  }, [user]);

  const clearSession = useCallback(() => {
    clearAllRequestCaches();
    removeStoredToken();
    setUser(null);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initAuth() {
      if (getStoredToken()) {
        try {
          const currentUser = await authApi.getCurrentUser();
          if (!cancelled) setUser(currentUser);
        } catch {
          if (!cancelled) clearSession();
        }
      }
      if (!cancelled) setIsLoading(false);
    }

    initAuth();

    // apiClient fires this on any 401 so an expired token signs the user out.
    window.addEventListener('auth:unauthorized', clearSession);
    return () => {
      cancelled = true;
      window.removeEventListener('auth:unauthorized', clearSession);
    };
  }, [clearSession]);

  const finishLogin = useCallback(async (request: Promise<User>) => {
    const loggedIn = await request;
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const devLogin = useCallback(
    (email: string, name: string) => finishLogin(authApi.devLogin(email, name)),
    [finishLogin],
  );

  const passwordLogin = useCallback(
    (email: string, password: string) => finishLogin(authApi.passwordLogin(email, password)),
    [finishLogin],
  );

  const microsoftLogin = useCallback(
    (code: string, codeVerifier: string, nonce: string, redirectUri: string) =>
      finishLogin(authApi.microsoftLogin(code, codeVerifier, nonce, redirectUri)),
    [finishLogin],
  );

  const refreshUser = useCallback(async () => {
    setUser(await authApi.getCurrentUser());
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Local session is cleared regardless of network error
    } finally {
      clearAllRequestCaches();
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      isAuthenticated: !!user,
      isAdmin: user?.role === 'admin',
      isLoading,
      devLogin,
      passwordLogin,
      microsoftLogin,
      refreshUser,
      setUser,
      logout,
    }),
    [user, isLoading, devLogin, passwordLogin, microsoftLogin, refreshUser, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
