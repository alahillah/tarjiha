import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Database } from '@tarjiha/supabase';

import { useAuth } from '@/hooks/use-auth';
import { supabase } from '@/lib/supabase';

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

interface ProfileState {
  profile: Profile | null;
  isLoading: boolean;
  /**
   * True when we have ever successfully fetched (or definitively learned the
   * profile is missing) for the current user. Until this flips true, callers
   * — including AuthGate — should NOT treat `profile == null` as a signal that
   * the user needs onboarding, because we may simply be offline.
   */
  isHydrated: boolean;
  refresh: () => Promise<void>;
  updateProfile: (patch: ProfileUpdate) => Promise<Profile | null>;
}

const ProfileContext = createContext<ProfileState | null>(null);

const cacheKey = (userId: string) => `tarjiha.profile.${userId}`;

function isLikelyNetworkError(err: { message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message ?? '').toLowerCase();
  return (
    msg.includes('network') ||
    msg.includes('fetch') ||
    msg.includes('timeout') ||
    msg.includes('offline') ||
    msg.includes('failed to fetch')
  );
}

export const ProfileProvider = ({ children }: { children: React.ReactNode }) => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isHydrated, setIsHydrated] = useState(false);
  // Track the user id whose cache we've already hydrated so we don't race a
  // stale read against a fresh fetch.
  const hydratedForUserRef = useRef<string | null>(null);

  const fetchProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setIsLoading(false);
      setIsHydrated(true);
      return;
    }
    setIsLoading(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();
    if (error) {
      // eslint-disable-next-line no-console
      console.warn('[Tarjiha] Failed to load profile:', error.message);
      if (isLikelyNetworkError(error)) {
        // Offline / transient: keep whatever profile we already have
        // (possibly from AsyncStorage) so AuthGate doesn't bounce the user to
        // /(onboarding). isHydrated stays as-is too — if we hydrated from
        // cache we already flipped it; otherwise we remain "still loading".
        setIsLoading(false);
        return;
      }
      // Non-network failure: clear and mark hydrated (definitive answer).
      setProfile(null);
      setIsLoading(false);
      setIsHydrated(true);
      return;
    }
    const fresh = data ?? null;
    setProfile(fresh);
    setIsLoading(false);
    setIsHydrated(true);
    try {
      if (fresh) {
        await AsyncStorage.setItem(cacheKey(user.id), JSON.stringify(fresh));
      } else {
        await AsyncStorage.removeItem(cacheKey(user.id));
      }
    } catch {
      /* cache write best-effort */
    }
  }, [user]);

  // When user.id changes, hydrate from cache *synchronously after mount* and
  // then kick off the network fetch. We intentionally do NOT reset profile to
  // null first — if a cached value exists it should keep showing through the
  // refresh.
  useEffect(() => {
    const uid = user?.id;
    if (!uid) {
      hydratedForUserRef.current = null;
      setProfile(null);
      setIsHydrated(true);
      setIsLoading(false);
      return;
    }
    if (hydratedForUserRef.current === uid) return;
    hydratedForUserRef.current = uid;
    setIsLoading(true);
    setIsHydrated(false);
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(cacheKey(uid));
        if (raw && hydratedForUserRef.current === uid) {
          try {
            const cached = JSON.parse(raw) as Profile;
            setProfile(cached);
            // We have a usable profile even if the network fetch later fails.
            setIsHydrated(true);
          } catch {
            /* corrupted cache — ignore */
          }
        }
      } catch {
        /* read best-effort */
      }
    })();
  }, [user?.id]);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  const updateProfile = useCallback<ProfileState['updateProfile']>(
    async (patch) => {
      if (!user) return null;
      const { data, error } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', user.id)
        .select('*')
        .single();
      if (error) throw error;
      setProfile(data);
      setIsHydrated(true);
      try {
        await AsyncStorage.setItem(cacheKey(user.id), JSON.stringify(data));
      } catch {
        /* cache write best-effort */
      }
      return data;
    },
    [user],
  );

  const value = useMemo<ProfileState>(
    () => ({ profile, isLoading, isHydrated, refresh: fetchProfile, updateProfile }),
    [profile, isLoading, isHydrated, fetchProfile, updateProfile],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
};

export const useProfile = (): ProfileState => {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used inside <ProfileProvider>');
  return ctx;
};
