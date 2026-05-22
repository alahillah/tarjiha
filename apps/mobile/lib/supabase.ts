/**
 * Supabase client for the Tarjiha mobile app.
 *
 * Storage strategy:
 * - Native (iOS/Android): expo-secure-store wrapped to match Supabase's
 *   storage interface (Keychain on iOS, EncryptedSharedPreferences on Android).
 * - Web: localStorage (used implicitly by supabase-js when persistSession is
 *   true and no storage is provided in a browser environment).
 *
 * We polyfill URL globally because supabase-js + Hermes need it on native.
 */

import 'react-native-url-polyfill/auto';

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createTarjihaClient, type TarjihaSupabaseClient } from '@tarjiha/supabase';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  // eslint-disable-next-line no-console
  console.warn(
    '[Tarjiha] EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY is not set. ' +
      'Copy apps/mobile/.env.example to apps/mobile/.env and fill in real values.',
  );
}

/**
 * SecureStore has a 2048-byte item size limit per key. Supabase auth tokens
 * (with refresh + access + provider info) can exceed this, so we transparently
 * chunk values across multiple keys.
 */
const CHUNK_SIZE = 1800;

const secureStorage = {
  getItem: async (key: string): Promise<string | null> => {
    const head = await SecureStore.getItemAsync(key);
    if (head === null) return null;
    if (!head.startsWith('__chunked__:')) return head;
    const count = Number.parseInt(head.slice('__chunked__:'.length), 10);
    if (!Number.isFinite(count)) return null;
    const parts: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const part = await SecureStore.getItemAsync(`${key}.${i}`);
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }
    const parts: string[] = [];
    for (let i = 0; i < value.length; i += CHUNK_SIZE) {
      parts.push(value.slice(i, i + CHUNK_SIZE));
    }
    await SecureStore.setItemAsync(key, `__chunked__:${parts.length}`);
    await Promise.all(parts.map((part, i) => SecureStore.setItemAsync(`${key}.${i}`, part)));
  },
  removeItem: async (key: string): Promise<void> => {
    const head = await SecureStore.getItemAsync(key);
    await SecureStore.deleteItemAsync(key);
    if (head?.startsWith('__chunked__:')) {
      const count = Number.parseInt(head.slice('__chunked__:'.length), 10);
      if (Number.isFinite(count)) {
        await Promise.all(
          Array.from({ length: count }, (_, i) => SecureStore.deleteItemAsync(`${key}.${i}`)),
        );
      }
    }
  },
};

export const supabase: TarjihaSupabaseClient = createTarjihaClient({
  url: SUPABASE_URL ?? 'http://invalid',
  anonKey: SUPABASE_ANON_KEY ?? 'invalid',
  storage: Platform.OS === 'web' ? undefined : secureStorage,
});
