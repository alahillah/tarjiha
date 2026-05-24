import { useEffect, useState } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';
import { useOptionalThemePreference } from './use-theme-preference';

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web.
 * Honors user theme preference when the provider is mounted.
 */
export function useColorScheme(): 'light' | 'dark' {
  const [hasHydrated, setHasHydrated] = useState(false);
  useEffect(() => {
    setHasHydrated(true);
  }, []);

  const device = useRNColorScheme();
  const pref = useOptionalThemePreference();

  if (!hasHydrated) return 'light';
  if (pref) return pref.effective;
  return device === 'dark' ? 'dark' : 'light';
}
