import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme as useDeviceColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UnistylesRuntime } from 'react-native-unistyles';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = '@tarjiha/theme';
const isThemePref = (v: unknown): v is ThemePreference =>
  v === 'system' || v === 'light' || v === 'dark';

interface ThemePreferenceState {
  preference: ThemePreference;
  /** The resolved colour scheme actually in use ('light' | 'dark'). */
  effective: 'light' | 'dark';
  setPreference: (p: ThemePreference) => Promise<void>;
}

const ThemePreferenceContext = createContext<ThemePreferenceState | null>(null);

const applyToUnistyles = (preference: ThemePreference) => {
  try {
    if (preference === 'system') {
      UnistylesRuntime.setAdaptiveThemes(true);
    } else {
      UnistylesRuntime.setAdaptiveThemes(false);
      UnistylesRuntime.setTheme(preference);
    }
  } catch {
    /* ignore — Unistyles may not be ready at very first render */
  }
};

export const ThemePreferenceProvider = ({ children }: { children: React.ReactNode }) => {
  const deviceScheme = useDeviceColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (!cancelled && isThemePref(stored)) {
          setPreferenceState(stored);
          applyToUnistyles(stored);
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setPreference = useCallback(async (p: ThemePreference) => {
    setPreferenceState(p);
    applyToUnistyles(p);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, p);
    } catch {
      /* ignore */
    }
  }, []);

  const effective: 'light' | 'dark' = useMemo(() => {
    if (preference === 'system') return deviceScheme === 'dark' ? 'dark' : 'light';
    return preference;
  }, [preference, deviceScheme]);

  const value = useMemo(
    () => ({ preference, effective, setPreference }),
    [preference, effective, setPreference],
  );

  return (
    <ThemePreferenceContext.Provider value={value}>{children}</ThemePreferenceContext.Provider>
  );
};

export const useThemePreference = (): ThemePreferenceState => {
  const ctx = useContext(ThemePreferenceContext);
  if (!ctx) throw new Error('useThemePreference must be used inside <ThemePreferenceProvider>');
  return ctx;
};

/** Non-throwing variant: returns null if no provider is mounted. */
export const useOptionalThemePreference = (): ThemePreferenceState | null =>
  useContext(ThemePreferenceContext);
