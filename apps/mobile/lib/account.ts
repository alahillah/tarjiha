import { supabase } from '@/lib/supabase';

/**
 * Permanently delete the signed-in user's account via the `delete_account`
 * RPC, then clear the local session. After this resolves the device drops back
 * to a fresh guest session (AuthProvider re-bootstraps an anonymous user), so
 * the app stays browsable without a login wall.
 */
export async function deleteAccount(): Promise<void> {
  const { error } = await supabase.rpc('delete_account');
  if (error) throw error;
  // The JWT is now invalid; clear it locally so we don't keep a dead session.
  await supabase.auth.signOut();
}
