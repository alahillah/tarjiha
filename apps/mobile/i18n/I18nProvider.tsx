import { useEffect, useMemo, useRef, useState } from 'react';
import { I18nManager, Platform } from 'react-native';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { I18nextProvider } from 'react-i18next';

import { type Locale, createI18n, isRTL, isSupportedLocale, resolveLocale } from '@tarjiha/i18n';

const LOCALE_STORAGE_KEY = '@tarjiha/locale';

const detectInitialLocale = (): Locale => {
  const tag = Localization.getLocales()[0]?.languageTag ?? null;
  return resolveLocale(tag);
};

const applyRTL = (locale: Locale) => {
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') {
      document.documentElement.dir = isRTL(locale) ? 'rtl' : 'ltr';
      document.documentElement.lang = locale;
    }
    return;
  }
  const wantRTL = isRTL(locale);
  if (I18nManager.isRTL !== wantRTL) {
    I18nManager.allowRTL(wantRTL);
    I18nManager.forceRTL(wantRTL);
    // NOTE: native RTL flips only take full effect after an app reload.
    // The language picker prompts the user to restart explicitly.
  }
};

export interface I18nProviderProps {
  children: React.ReactNode;
  /** Optional override (mainly for tests/storybook). */
  initialLocale?: Locale;
}

/**
 * Mount this once near the root of the Expo app.
 *
 * Locale resolution order on cold start:
 *   1. `initialLocale` prop (tests/storybook only)
 *   2. `@tarjiha/locale` in AsyncStorage (whatever the user last picked)
 *   3. Device locale via expo-localization, mapped to a supported locale
 *
 * Locale changes triggered elsewhere via `i18n.changeLanguage(...)` are
 * observed here, persisted to AsyncStorage, and applied to text direction.
 */
export const I18nProvider = ({ children, initialLocale }: I18nProviderProps) => {
  const [locale, setLocale] = useState<Locale>(() => initialLocale ?? detectInitialLocale());
  // We must NOT apply RTL based on the device-detected locale before checking
  // AsyncStorage — on iOS `I18nManager.forceRTL` is async-persisted (effective
  // only after the next reload) and `I18nManager.isRTL` doesn't update
  // synchronously, so an early `applyRTL('en')` followed by a later
  // `applyRTL('ar')` becomes a no-op and the pending RTL flag toggles every
  // cold start. Gate the first apply on hydration.
  const [hydrated, setHydrated] = useState(Boolean(initialLocale));

  const i18nRef = useRef(createI18n({ locale, debug: __DEV__ }));

  // On first mount, hydrate the locale from AsyncStorage if it differs from
  // the device-detected one. This keeps the user's pick across cold starts
  // without an extra round-trip.
  useEffect(() => {
    if (initialLocale) return;
    let cancelled = false;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(LOCALE_STORAGE_KEY);
        if (cancelled) return;
        if (stored && isSupportedLocale(stored) && stored !== i18nRef.current.language) {
          await i18nRef.current.changeLanguage(stored);
        }
      } catch {
        /* ignore — fall back to device locale */
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialLocale]);

  useEffect(() => {
    if (!hydrated) return;
    applyRTL(locale);
  }, [locale, hydrated]);

  useEffect(() => {
    const handler = (lng: string) => {
      if (!isSupportedLocale(lng)) return;
      setLocale(lng);
      // Persist so cold start uses the user's pick instead of the device locale.
      AsyncStorage.setItem(LOCALE_STORAGE_KEY, lng).catch(() => {});
    };
    const instance = i18nRef.current;
    instance.on('languageChanged', handler);
    return () => {
      instance.off('languageChanged', handler);
    };
  }, []);

  const instance = useMemo(() => i18nRef.current, []);

  return <I18nextProvider i18n={instance}>{children}</I18nextProvider>;
};
