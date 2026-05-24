import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Database } from '@tarjiha/supabase';

import { useAuth } from '@/hooks/use-auth';
import { supabase } from '@/lib/supabase';

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

interface ProfileState {
  profile: Profile | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
  updateProfile: (patch: ProfileUpdate) => Promise<Profile | null>;
}

const ProfileContext = createContext<ProfileState | null>(null);

export const ProfileProvider = ({ children }: { children: React.ReactNode }) => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setIsLoading(false);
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
    }
    setProfile(data ?? null);
    setIsLoading(false);
  }, [user]);

  // CRITICAL: when user.id changes, mark loading synchronously so AuthGate
  // doesn't briefly route to /(onboarding) using a stale (null) profile.
  useEffect(() => {
    if (user) {
      setIsLoading(true);
      setProfile(null);
    }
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
      return data;
    },
    [user],
  );

  const value = useMemo<ProfileState>(
    () => ({ profile, isLoading, refresh: fetchProfile, updateProfile }),
    [profile, isLoading, fetchProfile, updateProfile],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
};

export const useProfile = (): ProfileState => {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used inside <ProfileProvider>');
  return ctx;
};
