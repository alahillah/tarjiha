import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/hooks/use-auth';
import { useProfile } from '@/hooks/use-profile';
import { listMyMosques, type MyMosque } from '@/lib/mosques';
import { supabase } from '@/lib/supabase';

export type UseMyMosques = {
  mosques: MyMosque[];
  /** The currently selected primary mosque, or null if none / not joined any. */
  primary: MyMosque | null;
  isLoading: boolean;
  /** Update the primary mosque (null = clear). */
  selectPrimary: (mosqueId: string | null) => Promise<void>;
  refresh: () => Promise<void>;
};

/**
 * Returns the user's joined mosques plus their selected primary.
 * If the profile has no primary set but the user has joined mosques,
 * defaults to the most-recently joined one (without persisting that).
 */
export function useMyMosques(): UseMyMosques {
  const { user } = useAuth();
  const { profile, updateProfile } = useProfile();
  const [mosques, setMosques] = useState<MyMosque[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setMosques([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const list = await listMyMosques(user.id);
      setMosques(list);
    } catch {
      setMosques([]);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  // Refresh when the screen regains focus (e.g. user navigates back from the
  // mosque detail page right after joining).
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Realtime: react to join/leave on this user's memberships so the home
  // page updates without waiting for a focus change or app restart.
  // Wrapped defensively — websocket setup must never crash the app.
  useEffect(() => {
    if (!user) return;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        // Unique per-instance name so a re-subscribe never calls .on() on an
        // already-subscribed channel (Supabase throws there). See events.ts.
        .channel(`mosque_members:${user.id}:${Math.random().toString(36).slice(2)}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'mosque_members', filter: `user_id=eq.${user.id}` },
          () => {
            void load();
          },
        )
        .subscribe();
    } catch (err) {
      if (__DEV__) console.warn('[useMyMosques] realtime subscribe failed', err);
    }
    return () => {
      try {
        if (channel) supabase.removeChannel(channel);
      } catch {
        /* ignore */
      }
    };
  }, [user, load]);

  const selectPrimary = useCallback(
    async (mosqueId: string | null) => {
      if (!user) return;
      await updateProfile({ primary_mosque_id: mosqueId });
    },
    [user, updateProfile],
  );

  const primaryId = profile?.primary_mosque_id ?? null;
  const primary =
    mosques.find((m) => m.id === primaryId) ?? mosques[0] ?? null;

  return { mosques, primary, isLoading, selectPrimary, refresh: load };
}
