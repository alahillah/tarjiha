import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { QuranReadingTheme, QuranSettings } from '@/lib/quran/types';

const STORAGE_KEY = '@tarjiha/quran/settings';

export const DEFAULT_QURAN_SETTINGS: QuranSettings = {
  readingTheme: 'auto',
  fontScale: 1,
  translationKey: null,
  reciter: 'husary',
};

export const FONT_SCALE_MIN = 0.85;
export const FONT_SCALE_MAX = 1.3;

const READING_THEMES: QuranReadingTheme[] = ['auto', 'light', 'sepia', 'dark'];

function sanitize(raw: unknown): QuranSettings {
  const value = (raw ?? {}) as Partial<QuranSettings>;
  return {
    readingTheme: READING_THEMES.includes(value.readingTheme as QuranReadingTheme)
      ? (value.readingTheme as QuranReadingTheme)
      : DEFAULT_QURAN_SETTINGS.readingTheme,
    fontScale:
      typeof value.fontScale === 'number'
        ? Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, value.fontScale))
        : DEFAULT_QURAN_SETTINGS.fontScale,
    translationKey: typeof value.translationKey === 'string' ? value.translationKey : null,
    reciter: typeof value.reciter === 'string' ? value.reciter : DEFAULT_QURAN_SETTINGS.reciter,
  };
}

interface QuranSettingsState {
  settings: QuranSettings;
  setSetting: <K extends keyof QuranSettings>(key: K, value: QuranSettings[K]) => void;
}

const QuranSettingsContext = createContext<QuranSettingsState | null>(null);

export function QuranSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<QuranSettings>(DEFAULT_QURAN_SETTINGS);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (!cancelled && stored) setSettings(sanitize(JSON.parse(stored)));
      } catch {
        // keep defaults
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setSetting = useCallback(
    <K extends keyof QuranSettings>(key: K, value: QuranSettings[K]) => {
      setSettings((prev) => {
        const next = sanitize({ ...prev, [key]: value });
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [],
  );

  const value = useMemo(() => ({ settings, setSetting }), [settings, setSetting]);
  return <QuranSettingsContext.Provider value={value}>{children}</QuranSettingsContext.Provider>;
}

export function useQuranSettings(): QuranSettingsState {
  const ctx = useContext(QuranSettingsContext);
  if (!ctx) throw new Error('useQuranSettings must be used within QuranSettingsProvider');
  return ctx;
}
