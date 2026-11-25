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

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

const mapSessionUser = (sessionUser) => {
  if (!sessionUser) return null;
  return {
    ...sessionUser,
    id: sessionUser.id,
    displayName: sessionUser.name || sessionUser.email,
    photoURL: sessionUser.image || null,
  };
};

export const AuthProvider = ({ children }) => {
  const { data: session, isPending, refetch: refetchSession } = authClient.useSession();
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const profileLoadedFor = useRef(null);

  const sessionUserId = session?.user?.id || null;

  const loadProfile = useCallback(async (sessionUser) => {
    try {
      const response = await apiService.createUser({
        name: sessionUser.name || sessionUser.email || 'User',
        email: sessionUser.email || '',
        picture: sessionUser.image || '',
      });
      if (response?.success) {
        setUserData(response.user);
        return response.user;
      }
      throw new Error(response?.detail || 'Could not load profile');
    } catch (error) {
      console.error('Error loading user profile:', error);
      const fallback = {
        name: sessionUser.name || sessionUser.email || 'User',
        email: sessionUser.email || '',
        avatar: sessionUser.image || '',
        imagesGenerated: 0,
        demoLimit: 0,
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

    const sessionUser = session?.user || null;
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

  const signInWithEmail = useCallback(async (email, password) => {
    const result = await authClient.signIn.email({ email, password });
    if (result.error) {
      throw new Error(result.error.message || 'Sign in failed');
    }
    return result.data;
  }, []);

  const signUpWithEmail = useCallback(async (name, email, password) => {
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

  const sendVerificationEmail = useCallback(async (email) => {
    const result = await authClient.sendVerificationEmail({ email, callbackURL: '/' });
    if (result.error) {
      throw new Error(result.error.message || 'Could not send verification email');
    }
    return result.data;
  }, []);

  const requestPasswordReset = useCallback(async (email) => {
    const result = await authClient.requestPasswordReset({
      email,
      redirectTo: '/reset-password',
    });
    if (result.error) {
      throw new Error(result.error.message || 'Could not send reset email');
    }
    return result.data;
  }, []);

  const checkGenerationLimit = useCallback(async () => {
    if (!user) return false;
    try {
      const response = await apiService.checkGenerationLimit();
      return response.success ? response.canGenerate : false;
    } catch (error) {
      console.error('Error checking generation limit:', error);
      return false;
    }
  }, [user]);

  const incrementGenerationCount = useCallback(async () => {
    if (!user) return;
    try {
      const response = await apiService.incrementGenerationCount();
      if (response.success) {
        setUserData(response.user);
        return response.user;
      }
    } catch (error) {
      console.error('Error incrementing generation count:', error);
    }
  }, [user]);

  const refreshUserData = useCallback(async () => {
    if (!user) return;
    try {
      const response = await apiService.getUserProfile();
      if (response.success) {
        setUserData(response.user);
        return response.user;
      }
    } catch (error) {
      console.error('Error refreshing user data:', error);
    }
  }, [user]);

  const value = useMemo(() => ({
    user,
    userData,
    loading,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    sendVerificationEmail,
    requestPasswordReset,
    checkGenerationLimit,
    incrementGenerationCount,
    refreshUserData,
    refetchSession,
    isAuthenticated: !!user,
  }), [
    user,
    userData,
    loading,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    sendVerificationEmail,
    requestPasswordReset,
    checkGenerationLimit,
    incrementGenerationCount,
    refreshUserData,
    refetchSession,
  ]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
