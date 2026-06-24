/**
 * Guest → real account upgrades.
 *
 * Every device runs as a Supabase *anonymous* user until it signs in (see
 * hooks/use-auth.tsx). When a guest signs in we want to LINK the new identity
 * to that anonymous account so the same `user.id` is kept and everything the
 * guest already has (profile prefs, joined mosques, etc.) carries over.
 *
 * Linking can fail — the identity may already belong to another account, or
 * manual linking may be unavailable — in which case we fall back to a normal
 * sign-in. For that fallback we make a best-effort copy of the guest's
 * preferences onto the destination account, but only when it's a brand-new
 * (unonboarded) account so we never clobber an existing user's settings.
 */

import { supabase } from '@/lib/supabase';

type IdTokenProvider = 'apple' | 'google';

/** True when the current Supabase session is an anonymous (guest) user. */
export async function currentUserIsAnonymous(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.is_anonymous === true;
}

interface GuestPrefsSnapshot {
  uid: string;
  display_name: string | null;
  locale: string;
  calc_method: string;
  asr_school: string;
  notif_prefs: unknown;
}

/**
 * Capture the current guest's preferences before a sign-in switches the
 * session. Returns null when there is no anonymous session or no profile yet.
 */
export async function snapshotGuestPrefs(): Promise<GuestPrefsSnapshot | null> {
  const { data: sess } = await supabase.auth.getSession();
  const user = sess.session?.user;
  if (!user || user.is_anonymous !== true) return null;
  const { data } = await supabase
    .from('profiles')
    .select('display_name, locale, calc_method, asr_school, notif_prefs')
    .eq('id', user.id)
    .maybeSingle();
  if (!data) return null;
  return { uid: user.id, ...data };
}

/**
 * After a fresh (non-linked) sign-in, copy the guest's preferences onto the
 * destination account — but only if it's a different, brand-new account, so we
 * never overwrite an existing user's settings. No-op when the account was
 * linked in place (same uid) since the profile already carries the prefs.
 */
export async function applyGuestPrefsIfFresh(snap: GuestPrefsSnapshot | null): Promise<void> {
  if (!snap) return;
  const { data: sess } = await supabase.auth.getSession();
  const user = sess.session?.user;
  if (!user || user.id === snap.uid) return; // linked in place → nothing to do
  const { data: prof } = await supabase
    .from('profiles')
    .select('onboarded_at')
    .eq('id', user.id)
    .maybeSingle();
  if (!prof || prof.onboarded_at) return; // existing/onboarded account → don't clobber
  try {
    await supabase
      .from('profiles')
      .update({
        ...(snap.display_name ? { display_name: snap.display_name } : {}),
        locale: snap.locale as never,
        calc_method: snap.calc_method as never,
        asr_school: snap.asr_school as never,
        notif_prefs: snap.notif_prefs as never,
      })
      .eq('id', user.id);
  } catch {
    /* best-effort — never block sign-in on a prefs copy */
  }
}

/**
 * Native social sign-in. Links the provider identity to the current guest when
 * possible (preserving the user id), otherwise signs in fresh and migrates the
 * guest's prefs. Throws on a genuine auth failure.
 */
export async function linkOrSignInWithIdToken(args: {
  provider: IdTokenProvider;
  token: string;
  nonce?: string;
}): Promise<void> {
  if (await currentUserIsAnonymous()) {
    const { error: linkError } = await supabase.auth.linkIdentity({
      provider: args.provider,
      token: args.token,
      nonce: args.nonce,
    });
    if (!linkError) return; // linked in place — prefs preserved automatically
    if (__DEV__) {
      console.warn('[auth] linkIdentity failed, signing in fresh:', linkError.message);
    }
  }
  const snap = await snapshotGuestPrefs();
  const { error } = await supabase.auth.signInWithIdToken({
    provider: args.provider,
    token: args.token,
    nonce: args.nonce,
  });
  if (error) throw error;
  await applyGuestPrefsIfFresh(snap);
}

/**
 * Web social sign-in (OAuth redirect). Links to the guest when possible,
 * otherwise starts a normal OAuth sign-in.
 */
export async function linkOrSignInWithOAuth(
  provider: IdTokenProvider,
  redirectTo?: string,
): Promise<void> {
  if (await currentUserIsAnonymous()) {
    const { error: linkError } = await supabase.auth.linkIdentity({
      provider,
      options: { redirectTo },
    });
    if (!linkError) return;
    if (__DEV__) {
      console.warn('[auth] linkIdentity (oauth) failed, signing in fresh:', linkError.message);
    }
  }
  const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
  if (error) throw error;
}
