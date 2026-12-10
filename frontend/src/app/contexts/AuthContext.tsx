'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import apiService from '../services/apiService';
import { authClient } from '../lib/auth-client';
import type { SessionUser, UserProfile } from '../../types/auth';

export interface AuthContextValue {
  user: SessionUser | null;
  userData: UserProfile | null;
  loading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<unknown>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<unknown>;
  signOut: () => Promise<void>;
  sendVerificationEmail: (email: string) => Promise<unknown>;
  requestPasswordReset: (email: string) => Promise<unknown>;
  refreshUserData: () => Promise<UserProfile | undefined>;
  refetchSession: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface RawSessionUser {
  id: string;
  name?: string | null;
  email: string;
  image?: string | null;
  emailVerified?: boolean;
}

const mapSessionUser = (sessionUser: RawSessionUser | null | undefined): SessionUser | null => {
  if (!sessionUser) return null;
  return {
    id: sessionUser.id,
    name: sessionUser.name || sessionUser.email,
    email: sessionUser.email,
    image: sessionUser.image ?? null,
    emailVerified: sessionUser.emailVerified,
    displayName: sessionUser.name || sessionUser.email,
    photoURL: sessionUser.image || null,
  };
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const { data: session, isPending, refetch: refetchSession } = authClient.useSession();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [userData, setUserData] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const profileLoadedFor = useRef<string | null>(null);

  const sessionUserId = session?.user?.id || null;

  const loadProfile = useCallback(async (sessionUser: RawSessionUser): Promise<UserProfile> => {
    try {
      const response = await apiService.createUser({
        name: sessionUser.name || sessionUser.email || 'User',
        email: sessionUser.email || '',
        picture: sessionUser.image || '',
      });
      if (response?.success && response.user) {
        setUserData(response.user);
        return response.user;
      }
      throw new Error(response?.detail || 'Could not load profile');
    } catch (error) {
      console.error('Error loading user profile:', error);
      const fallback: UserProfile = {
        name: sessionUser.name || sessionUser.email || 'User',
        email: sessionUser.email || '',
        avatar: sessionUser.image || '',
      };
      setUserData(fallback);
      return fallback;
    }
  }, []);

  useEffect(() => {
    if (isPending) {
      setLoading(true);
      return;
    }

    const sessionUser = session?.user as RawSessionUser | undefined;
    if (!sessionUser) {
      setUser(null);
      setUserData(null);
      profileLoadedFor.current = null;
      setLoading(false);
      return;
    }

    setUser(mapSessionUser(sessionUser));
    if (profileLoadedFor.current === sessionUser.id) {
      setLoading(false);
      return;
    }

    profileLoadedFor.current = sessionUser.id;
    setLoading(true);
    loadProfile(sessionUser).finally(() => setLoading(false));
  }, [isPending, loadProfile, sessionUserId, session?.user]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const result = await authClient.signIn.email({ email, password });
    if (result.error) {
      throw new Error(result.error.message || 'Sign in failed');
    }
    return result.data;
  }, []);

  const signUpWithEmail = useCallback(async (name: string, email: string, password: string) => {
    const result = await authClient.signUp.email({ name, email, password });
    if (result.error) {
      throw new Error(result.error.message || 'Sign up failed');
    }
    return result.data;
  }, []);

  const signOut = useCallback(async () => {
    await authClient.signOut();
    profileLoadedFor.current = null;
    setUser(null);
    setUserData(null);
  }, []);

  const sendVerificationEmail = useCallback(async (email: string) => {
    const result = await authClient.sendVerificationEmail({ email, callbackURL: '/' });
    if (result.error) {
      throw new Error(result.error.message || 'Could not send verification email');
    }
    return result.data;
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    const result = await authClient.requestPasswordReset({
      email,
      redirectTo: '/reset-password',
    });
    if (result.error) {
      throw new Error(result.error.message || 'Could not send reset email');
    }
    return result.data;
  }, []);

  const refreshUserData = useCallback(async (): Promise<UserProfile | undefined> => {
    if (!user) return undefined;
    try {
      const response = await apiService.getUserProfile();
      if (response.success && response.user) {
        setUserData(response.user);
        return response.user;
      }
    } catch (error) {
      console.error('Error refreshing user data:', error);
    }
    return undefined;
  }, [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      userData,
      loading,
      signInWithEmail,
      signUpWithEmail,
      signOut,
      sendVerificationEmail,
      requestPasswordReset,
      refreshUserData,
      refetchSession,
      isAuthenticated: Boolean(user),
    }),
    [
      user,
      userData,
      loading,
      signInWithEmail,
      signUpWithEmail,
      signOut,
      sendVerificationEmail,
      requestPasswordReset,
      refreshUserData,
      refetchSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
