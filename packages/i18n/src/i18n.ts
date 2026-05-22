import i18next, { type i18n as I18nInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_LOCALE, type Locale, isSupportedLocale } from './constants';
import { NAMESPACES, resources } from './locales';

export interface CreateI18nOptions {
  /** Initial locale. If omitted or unsupported, falls back to DEFAULT_LOCALE. */
  locale?: string | null;
  /** Enable verbose logs in development. */
  debug?: boolean;
}

/**
 * Create and initialise an isolated i18next instance preloaded with all
 * Tarjiha resources. Returns the instance so callers can pass it to
 * `<I18nextProvider>` (web) or `useTranslation` (RN, when bound globally).
 */
export const createI18n = ({ locale, debug = false }: CreateI18nOptions = {}): I18nInstance => {
  const instance = i18next.createInstance();
  const resolved: Locale = isSupportedLocale(locale ?? undefined) ? (locale as Locale) : DEFAULT_LOCALE;

  void instance.use(initReactI18next).init({
    resources,
    lng: resolved,
    fallbackLng: DEFAULT_LOCALE,
    ns: [...NAMESPACES],
    defaultNS: 'common',
    debug,
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
    returnNull: false,
  });

  return instance;
};
