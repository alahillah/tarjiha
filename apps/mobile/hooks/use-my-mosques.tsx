import { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/hooks/use-auth';
import { useProfile } from '@/hooks/use-profile';
import { listMyMosques, type MyMosque } from '@/lib/mosques';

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
