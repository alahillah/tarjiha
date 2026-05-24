import { useColorScheme as useRNColorScheme } from 'react-native';
import { useOptionalThemePreference } from './use-theme-preference';

/**
 * App-wide color scheme hook. Returns the user's effective theme preference
 * ('light' | 'dark') if the ThemePreferenceProvider is mounted, otherwise
 * falls back to the device color scheme. Drop-in replacement for RN's
 * `useColorScheme`.
 */
export function useColorScheme(): 'light' | 'dark' {
  const device = useRNColorScheme();
  const pref = useOptionalThemePreference();
  if (pref) return pref.effective;
  return device === 'dark' ? 'dark' : 'light';
}
