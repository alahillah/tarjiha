import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { isSupportedLocale } from '@tarjiha/i18n';

import { useProfile } from '@/hooks/use-profile';

/**
 * Bridges `profiles.locale` (the server-side, multi-device source of truth)
 * into the i18n instance whenever a profile loads or its locale changes.
 *
 * - On sign-in (device B), the user's chosen locale from device A is applied
 *   automatically; text updates immediately and RTL takes effect on next reload.
 * - The `languageChanged` handler in I18nProvider then persists it to
 *   AsyncStorage so the locale survives cold starts even before profile loads.
 *
 * Renders nothing; mount once inside both I18nProvider and ProfileProvider.
 */
export const ProfileLocaleSync = () => {
  const { profile } = useProfile();
  const { i18n } = useTranslation();

  useEffect(() => {
    const target = profile?.locale;
    if (!target || !isSupportedLocale(target)) return;
    if (target === i18n.language) return;
    void i18n.changeLanguage(target);
  }, [profile?.locale, i18n]);

  return null;
};
