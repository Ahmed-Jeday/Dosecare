import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import {
  getSession as getSessionRequest,
  signIn as signInRequest,
  signUp as signUpRequest,
  signOut as signOutRequest,
  syncProfile,
} from '../services/auth.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profileError, setProfileError] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return undefined;
    }

    let active = true;

    getSessionRequest()
      .then(async (initialSession) => {
        if (!active) return;
        setSession(initialSession);
        if (!initialSession) {
          setUser(null);
          return;
        }

        try {
          setUser(await syncProfile(initialSession));
          setProfileError(null);
        } catch (error) {
          setProfileError(error);
        }
      })
      .catch((error) => {
        if (active) setProfileError(error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);

      if (event === 'SIGNED_OUT') {
        setUser(null);
        setProfileError(null);
        setLoading(false);
        return;
      }

      if (event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') return;

      if (event === 'SIGNED_IN' && nextSession) {
        setLoading(true);
        Promise.resolve()
          .then(() => syncProfile(nextSession))
          .then((profile) => {
            if (!active) return;
            setUser(profile);
            setProfileError(null);
          })
          .catch((error) => {
            if (active) setProfileError(error);
          })
          .finally(() => {
            if (active) setLoading(false);
          });
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (credentials) => {
    const result = await signInRequest(credentials);
    setSession(result.session);
    setUser(result.user);
    setProfileError(null);
    return result;
  }, []);

  const signUp = useCallback(async (details) => {
    const result = await signUpRequest(details);
    if (result.session) {
      setSession(result.session);
      setUser(result.user);
      setProfileError(null);
    }
    return result;
  }, []);

  const signOut = useCallback(async () => {
    await signOutRequest();
    setSession(null);
    setUser(null);
    setProfileError(null);
  }, []);

  const refreshUser = useCallback(async () => {
    setLoading(true);
    try {
      const currentSession = session || (await getSessionRequest());
      setSession(currentSession);
      if (!currentSession) {
        setUser(null);
        setProfileError(null);
        return null;
      }

      const profile = await syncProfile(currentSession);
      setUser(profile);
      setProfileError(null);
      return profile;
    } catch (error) {
      setProfileError(error);
      return null;
    } finally {
      setLoading(false);
    }
  }, [session]);

  const value = useMemo(
    () => ({
      user,
      session,
      loading,
      profileError,
      isAuthenticated: Boolean(user),
      signIn,
      signUp,
      signOut,
      refreshUser,
    }),
    [user, session, loading, profileError, signIn, signUp, signOut, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>.');
  return ctx;
}
