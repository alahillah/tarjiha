export const SUPPORTED_LOCALES = ['en', 'ar', 'ur'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

export const RTL_LOCALES: ReadonlySet<Locale> = new Set(['ar', 'ur']);

export const isRTL = (locale: Locale): boolean => RTL_LOCALES.has(locale);

export const isSupportedLocale = (value: string | null | undefined): value is Locale =>
  !!value && (SUPPORTED_LOCALES as readonly string[]).includes(value);

/**
 * Map an arbitrary BCP-47 tag (e.g. "en-US", "ar-EG", "ur-PK") to one of
 * our supported app locales, falling back to {@link DEFAULT_LOCALE}.
 */
export const resolveLocale = (tag: string | null | undefined): Locale => {
  if (!tag) return DEFAULT_LOCALE;
  const lower = tag.toLowerCase();
  const primary = lower.split(/[-_]/)[0];
  if (isSupportedLocale(primary)) return primary;
  return DEFAULT_LOCALE;
};
