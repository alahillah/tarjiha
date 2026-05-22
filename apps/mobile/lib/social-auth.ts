/**
 * Social sign-in (Apple + Google) for Tarjiha.
 *
 * Architecture:
 * - Native (iOS/Android): use native SDKs (expo-apple-authentication,
 *   @react-native-google-signin/google-signin) to obtain an ID token, then
 *   exchange via supabase.auth.signInWithIdToken(). This is the path that
 *   keeps Apple Sign-In native (required by App Store guideline 4.8) and
 *   gives Google its native sheet on Android.
 * - Web: use supabase.auth.signInWithOAuth({ provider }) which redirects the
 *   browser through Supabase's OAuth proxy.
 *
 * Env vars (set in apps/mobile/.env):
 *   EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID   — required (used to verify Google ID token on Supabase)
 *   EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID   — required on iOS native flow
 *
 * Supabase Dashboard config required for these to actually return a session:
 *   - Auth → Providers → Google: paste the WEB client ID + client secret
 *   - Auth → Providers → Apple: paste Service ID + key (.p8) + team ID
 */

import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import {
  GoogleSignin,
  statusCodes,
  isErrorWithCode,
  isSuccessResponse,
} from '@react-native-google-signin/google-signin';

import { supabase } from '@/lib/supabase';

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

let googleConfigured = false;
const ensureGoogleConfigured = () => {
  if (googleConfigured) return;
  if (!GOOGLE_WEB_CLIENT_ID) {
    throw new Error(
      '[Tarjiha] EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is not set. Google sign-in is disabled.',
    );
  }
  GoogleSignin.configure({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    iosClientId: GOOGLE_IOS_CLIENT_ID,
    // Request ID token + offline access so Supabase can verify and refresh.
    offlineAccess: false,
  });
  googleConfigured = true;
};

export class SocialAuthCancelled extends Error {
  constructor() {
    super('Cancelled');
    this.name = 'SocialAuthCancelled';
  }
}

/** True if Apple Sign-In can be offered on the current device. */
export const isAppleSignInAvailable = async (): Promise<boolean> => {
  if (Platform.OS !== 'ios') return false;
  return AppleAuthentication.isAvailableAsync();
};

/** True if a Google sign-in button should be shown. */
export const isGoogleSignInAvailable = (): boolean => {
  if (Platform.OS === 'web') return Boolean(GOOGLE_WEB_CLIENT_ID);
  return Boolean(GOOGLE_WEB_CLIENT_ID);
};

export const signInWithApple = async (): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'apple',
      options: { redirectTo: window.location.origin },
    });
    if (error) throw error;
    return;
  }

  // Apple requires a nonce: we send a SHA-256 hash to Apple and pass the raw
  // value to Supabase, which forwards it to Apple for verification.
  const rawNonce = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${Date.now()}-${Math.random()}`,
  );
  const hashedNonce = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    rawNonce,
  );

  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });

    if (!credential.identityToken) {
      throw new Error('No identityToken returned from Apple');
    }

    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
      nonce: rawNonce,
    });
    if (error) throw error;
  } catch (err) {
    if (
      err instanceof Error &&
      'code' in err &&
      (err as { code?: string }).code === 'ERR_REQUEST_CANCELED'
    ) {
      throw new SocialAuthCancelled();
    }
    throw err;
  }
};

export const signInWithGoogle = async (): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) throw error;
    return;
  }

  ensureGoogleConfigured();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();

    if (!isSuccessResponse(response)) {
      throw new SocialAuthCancelled();
    }

    const idToken = response.data.idToken;
    if (!idToken) throw new Error('No idToken returned from Google');

    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
    });
    if (error) throw error;
  } catch (err) {
    if (isErrorWithCode(err) && err.code === statusCodes.SIGN_IN_CANCELLED) {
      throw new SocialAuthCancelled();
    }
    throw err;
  }
};
