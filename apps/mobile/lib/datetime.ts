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

/**
 * YYYY-MM-DD for "today" as observed in the given IANA timezone — NOT the
 * device's calendar day. Prayer overrides and iqamah rules are keyed to the
 * mosque's local date, so always resolve "today" through the mosque timezone.
 */
export function todayIsoInTimezone(timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Add N calendar days to a YYYY-MM-DD string (UTC-safe, no DST drift). */
export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  const t = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days));
  const mm = String(t.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(t.getUTCDate()).padStart(2, '0');
  return `${t.getUTCFullYear()}-${mm}-${dd}`;
}
