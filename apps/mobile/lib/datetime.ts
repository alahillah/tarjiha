// Locale-aware date/time formatting bound to the app's i18n language rather
// than the device locale (which `toLocaleString()` with no argument uses).

export function localeTag(locale: string): string {
  if (locale === 'ar') return 'ar';
  if (locale === 'ur') return 'ur-PK';
  return 'en-GB';
}

export function formatDateTime(
  iso: string,
  locale: string,
  options?: Intl.DateTimeFormatOptions,
): string {
  return new Date(iso).toLocaleString(localeTag(locale), options);
}

export function formatDate(
  iso: string,
  locale: string,
  options?: Intl.DateTimeFormatOptions,
): string {
  return new Date(iso).toLocaleDateString(localeTag(locale), options);
}
