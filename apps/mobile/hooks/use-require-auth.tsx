import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/hooks/use-auth';
import { AuthPromptSheet } from '@/components/auth/AuthPromptSheet';

/**
 * Why a guest is being asked to sign in. Maps to `auth:gate.reasons.*` copy;
 * unknown reasons fall back to `auth:gate.defaultMessage`.
 */
export type AuthGateReason =
  | 'generic'
  | 'ask'
  | 'answer'
  | 'comment'
  | 'reportContent'
  | 'editPost'
  | 'joinMosque'
  | 'addMosque'
  | 'manageMosque'
  | 'flagMosque'
  | 'claimMosque'
  | 'applySheikh'
  | 'invites'
  | 'myMosques'
  | 'myPosts'
  | 'inbox';

interface RequireAuthApi {
  /** True when a real (non-anonymous) account is signed in. */
  isAuthenticated: boolean;
  /**
   * Gate a write/account action behind a real account. When a real account is
   * signed in, runs `action` and returns true. Otherwise opens the sign-in
   * prompt and returns false — so guests can browse but must sign in to write.
   */
  requireAuth: (reason?: AuthGateReason, action?: () => void) => boolean;
  /** Open the sign-in prompt directly (e.g. from a "Sign in" CTA). */
  promptSignIn: (reason?: AuthGateReason) => void;
}

const RequireAuthContext = createContext<RequireAuthApi | null>(null);

/**
 * Hosts the app-wide "sign in to continue" sheet and exposes `requireAuth`.
 * Mount once near the root (inside AuthProvider + the router + i18n contexts).
 */
export function AuthPromptProvider({ children }: { children: React.ReactNode }) {
  const { session, isAnonymous } = useAuth();
  const router = useRouter();
  const { t } = useTranslation('auth');
  const [reason, setReason] = useState<AuthGateReason | null>(null);

  // A guest holds an anonymous session; a real user holds a non-anonymous one.
  const isAuthenticated = !!session && !isAnonymous;

  const promptSignIn = useCallback((r: AuthGateReason = 'generic') => {
    setReason(r);
  }, []);

  const requireAuth = useCallback(
    (r: AuthGateReason = 'generic', action?: () => void) => {
      if (isAuthenticated) {
        action?.();
        return true;
      }
      setReason(r);
      return false;
    },
    [isAuthenticated],
  );

  const close = useCallback(() => setReason(null), []);
  const goSignIn = useCallback(() => {
    setReason(null);
    router.push('/(auth)/sign-in');
  }, [router]);

  // Reason-specific copy, falling back to the generic message for 'generic' or
  // any reason without a dedicated string.
  const message =
    reason && reason !== 'generic'
      ? t(`gate.reasons.${reason}`, { defaultValue: t('gate.defaultMessage') })
      : t('gate.defaultMessage');

  const api = useMemo<RequireAuthApi>(
    () => ({ isAuthenticated, requireAuth, promptSignIn }),
    [isAuthenticated, requireAuth, promptSignIn],
  );

  return (
    <RequireAuthContext.Provider value={api}>
      {children}
      <AuthPromptSheet
        visible={reason !== null}
        message={message}
        onSignIn={goSignIn}
        onClose={close}
      />
    </RequireAuthContext.Provider>
  );
}

export function useRequireAuth(): RequireAuthApi {
  const ctx = useContext(RequireAuthContext);
  if (!ctx) throw new Error('useRequireAuth must be used inside <AuthPromptProvider>');
  return ctx;
}
