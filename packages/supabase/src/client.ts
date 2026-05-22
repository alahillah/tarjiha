import { createClient, type SupabaseClient, type SupabaseClientOptions } from '@supabase/supabase-js';

import type { Database } from './types';

export type TarjihaSupabaseClient = SupabaseClient<Database>;

export interface CreateClientArgs {
  url: string;
  anonKey: string;
  /** Pass `expo-secure-store` (mobile) or `localStorage` (web) wrapped to the Supabase Storage interface. */
  storage?: SupabaseClientOptions<'public'>['auth'] extends infer A
    ? A extends { storage?: infer S }
      ? S
      : never
    : never;
  /** Override any of the underlying supabase-js options (e.g. global headers, realtime). */
  options?: Partial<SupabaseClientOptions<'public'>>;
}

/**
 * Create a typed Supabase client for Tarjiha. The same factory is used by the
 * Expo app (with SecureStore-backed auth storage) and Edge Functions
 * (with no persisted session).
 */
export const createTarjihaClient = ({
  url,
  anonKey,
  storage,
  options,
}: CreateClientArgs): TarjihaSupabaseClient => {
  if (!url) throw new Error('[Tarjiha] Supabase URL is required');
  if (!anonKey) throw new Error('[Tarjiha] Supabase anon key is required');

  return createClient<Database>(url, anonKey, {
    ...options,
    auth: {
      autoRefreshToken: true,
      persistSession: storage !== undefined,
      detectSessionInUrl: false,
      ...(storage ? { storage } : {}),
      ...(options?.auth ?? {}),
    },
  });
};
