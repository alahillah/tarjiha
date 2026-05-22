export const SUPPORTED_LOCALES = ['en', 'ar', 'ur'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const RTL_LOCALES: ReadonlySet<Locale> = new Set(['ar', 'ur']);

export const isRTL = (locale: Locale): boolean => RTL_LOCALES.has(locale);
