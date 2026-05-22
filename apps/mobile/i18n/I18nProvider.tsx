import { useEffect, useMemo, useRef, useState } from 'react';
import { I18nManager, Platform } from 'react-native';
import * as Localization from 'expo-localization';
import { I18nextProvider } from 'react-i18next';

import { type Locale, createI18n, isRTL, isSupportedLocale, resolveLocale } from '@tarjiha/i18n';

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
    // Phase 1 will add an explicit "restart to apply" UX with expo-updates.
  }
};

export interface I18nProviderProps {
  children: React.ReactNode;
  /** Optional override (mainly for tests/storybook). */
  initialLocale?: Locale;
}

/**
 * Mount this once near the root of the Expo app. It detects the device locale
 * via expo-localization, falls back to the default locale, and applies the
 * correct text direction for web (`dir` attribute) and native (`I18nManager`).
 *
 * Locale changes triggered elsewhere via `i18n.changeLanguage(...)` are
 * observed here and re-apply the text-direction.
 */
export const I18nProvider = ({ children, initialLocale }: I18nProviderProps) => {
  const [locale, setLocale] = useState<Locale>(() => initialLocale ?? detectInitialLocale());

  const i18nRef = useRef(createI18n({ locale, debug: __DEV__ }));

  useEffect(() => {
    applyRTL(locale);
  }, [locale]);

  useEffect(() => {
    const handler = (lng: string) => {
      if (isSupportedLocale(lng)) setLocale(lng);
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
