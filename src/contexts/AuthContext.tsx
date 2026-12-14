import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  created_at: string;
  updated_at: string;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  aalCurrent: 'aal1' | 'aal2' | null;
  aalNext: 'aal1' | 'aal2' | null;
  mfaRequired: boolean;
  hasMfaEnabled: boolean;
  signOut: () => Promise<void>;
  resetPasswordForEmail: (email: string) => Promise<{ error: Error | null }>;
  refreshAuthState: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const toAal = (level: string | null | undefined): 'aal1' | 'aal2' | null => (level === 'aal1' || level === 'aal2' ? level : null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [aalCurrent, setAalCurrent] = useState<'aal1' | 'aal2' | null>(null);
  const [aalNext, setAalNext] = useState<'aal1' | 'aal2' | null>(null);

  const hydrateUserData = useCallback(async (activeSession: Session | null) => {
    if (!activeSession?.user) {
      setProfile(null);
      setAalCurrent(null);
      setAalNext(null);
      return;
    }

    try {
      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalData) {
        setAalCurrent(toAal(aalData.currentLevel));
        setAalNext(toAal(aalData.nextLevel));
      }
    } catch {
      setAalCurrent(null);
      setAalNext(null);
    }

    try {
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('id, email, full_name, role, created_at, updated_at')
        .eq('id', activeSession.user.id)
        .maybeSingle();

      if (!profileError && profileData) {
        setProfile(profileData as UserProfile);
      } else {
        setProfile(null);
      }
    } catch {
      setProfile(null);
    }
  }, []);

  const refreshAuthState = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const activeSession = data.session ?? null;
    setSession(activeSession);
    setUser(activeSession?.user ?? null);
    await hydrateUserData(activeSession);
  }, [hydrateUserData]);

  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        const initialSession = data.session ?? null;
        setSession(initialSession);
        setUser(initialSession?.user ?? null);
        await hydrateUserData(initialSession);
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    void initializeAuth();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      void hydrateUserData(nextSession).finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [hydrateUserData]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setAalCurrent(null);
    setAalNext(null);
  }, []);

  const resetPasswordForEmail = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login`
    });
    return { error: error ? new Error(error.message) : null };
  }, []);

  const mfaRequired = Boolean(session && aalCurrent === 'aal1' && aalNext === 'aal2');
  const hasMfaEnabled = Boolean(aalNext === 'aal2');
  const isAuthenticated = Boolean(session && user);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        isLoading,
        isAuthenticated,
        aalCurrent,
        aalNext,
        mfaRequired,
        hasMfaEnabled,
        signOut,
        resetPasswordForEmail,
        refreshAuthState
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
