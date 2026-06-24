import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, User, AuthChangeEvent } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

interface AuthState {
  session: Session | null;
  user: User | null;
  /** True until the initial getSession() resolves. */
  isLoading: boolean;
  /**
   * True when the current session belongs to a Supabase *anonymous* (guest)
   * user. Guests can browse all content but must sign in to perform durable
   * write/account actions — see useRequireAuth.
   */
  isAnonymous: boolean;
  /**
   * Ensure a session exists, silently creating an anonymous (guest) one when
   * there is none. Safe to call repeatedly: it re-checks for an existing
   * session and guards against concurrent sign-ins. Returns true if a session
   * exists afterwards. Best-effort — stays false when offline.
   */
  ensureGuestSession: () => Promise<boolean>;
}

const AuthContext = createContext<AuthState | null>(null);

export interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Prevents firing concurrent anonymous sign-ins (e.g. init + sign-out effect).
  const guestInFlightRef = useRef(false);

  const ensureGuestSession = useCallback(async () => {
    // A session may have arrived between the caller's check and now.
    const { data: current } = await supabase.auth.getSession();
    if (current.session) return true;
    if (guestInFlightRef.current) return false;
    guestInFlightRef.current = true;
    try {
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) {
        if (__DEV__) console.warn('[auth] anonymous sign-in failed:', error.message);
        return false;
      }
      // onAuthStateChange delivers the new session to state; report optimistically.
      return !!data.session;
    } catch (err) {
      if (__DEV__) console.warn('[auth] anonymous sign-in threw:', err);
      return false;
    } finally {
      guestInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }: { data: { session: Session | null } }) => {
      if (!active) return;
      setSession(data.session);
      setIsLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange(
      (_event: AuthChangeEvent, newSession: Session | null) => {
        if (!active) return;
        setSession(newSession);
      },
    );

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // Bootstrap (and, after a sign-out, re-establish) a guest session whenever we
  // settle on a session-less state, so the app never dead-ends on a login wall.
  // ensureGuestSession no-ops while offline; AuthGate retries it on reconnect.
  useEffect(() => {
    if (isLoading || session) return;
    void ensureGuestSession();
  }, [isLoading, session, ensureGuestSession]);

  const user = session?.user ?? null;
  const isAnonymous = user?.is_anonymous === true;

  const value = useMemo<AuthState>(
    () => ({ session, user, isLoading, isAnonymous, ensureGuestSession }),
    [session, user, isLoading, isAnonymous, ensureGuestSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthState => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
