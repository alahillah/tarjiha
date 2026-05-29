// Iqamah computation: pure, offline-friendly, timezone-aware.
//
// A mosque has a set of `IqamahRule`s, each scoped by prayer, weekday mask, and
// optional date window. For a given target date+prayer, we pick the
// "most-specific" matching rule (narrowest date window, then narrowest weekday
// mask, then most recent createdAt) and either:
//   * offset → adhan + offsetMinutes
//   * fixed  → time-of-day in the mosque's IANA timezone

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'jumuah';
export type IqamahMode = 'offset' | 'fixed';

export type IqamahRule = {
  id: string;
  prayer: PrayerName;
  mode: IqamahMode;
  offsetMinutes: number | null;
  // "HH:MM" or "HH:MM:SS" wall-clock time in the mosque's timezone.
  fixedTime: string | null;
  // 7-bit mask: bit 0 = Sunday … bit 6 = Saturday.
  weekdayMask: number;
  validFrom: string | null; // YYYY-MM-DD
  validTo: string | null;   // YYYY-MM-DD
  createdAt: string;        // ISO
};

// The date key is a UTC-midnight instant representing a mosque-local calendar
// day, so we must read its weekday in UTC too (getUTCDay), otherwise machines in
// a negative-offset timezone resolve the previous day → off-by-one weekday.
// getUTCDay returns 0 for Sunday, matching our mask convention.
const dayBit = (d: Date): number => 1 << d.getUTCDay();

// Parse "YYYY-MM-DD" into a UTC midnight for ordering.
const parseIsoDate = (s: string): number => {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};

function ruleMatches(rule: IqamahRule, dateInMosqueTz: Date): boolean {
  if ((rule.weekdayMask & dayBit(dateInMosqueTz)) === 0) return false;
  // Compare on the local-Y-M-D string to avoid TZ off-by-one.
  const y = dateInMosqueTz.getUTCFullYear();
  const m = String(dateInMosqueTz.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dateInMosqueTz.getUTCDate()).padStart(2, '0');
  const iso = `${y}-${m}-${d}`;
  if (rule.validFrom && iso < rule.validFrom) return false;
  if (rule.validTo && iso > rule.validTo) return false;
  return true;
}

// Specificity score: smaller = more specific.
// Date windows beat weekday-only specificity; weekday-only beats "always".
function specificity(rule: IqamahRule): number {
  let s = 0;
  if (rule.validFrom == null && rule.validTo == null) s += 1_000_000;
  else if (rule.validFrom == null || rule.validTo == null) s += 1_000;
  // Wider weekday masks (more bits set) are less specific.
  let bits = 0;
  for (let b = 0; b < 7; b++) if (rule.weekdayMask & (1 << b)) bits++;
  s += bits;
  return s;
}

export function pickRuleFor(
  rules: ReadonlyArray<IqamahRule>,
  prayer: PrayerName,
  dateInMosqueTz: Date,
): IqamahRule | null {
  const candidates = rules.filter(
    (r) => r.prayer === prayer && ruleMatches(r, dateInMosqueTz),
  );
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const da = specificity(a);
    const db = specificity(b);
    if (da !== db) return da - db;
    // tiebreak: most recently created wins
    return b.createdAt.localeCompare(a.createdAt);
  });
  return candidates[0] ?? null;
}

// Build a UTC Date from a mosque-local Y-M-D plus a wall-clock "HH:MM[:SS]".
// We compute the UTC instant whose representation in `timezone` equals that
// wall time on that calendar date.
export function wallTimeInTimezoneToUtc(
  dateInMosqueTz: Date,
  hhmmss: string,
  timezone: string,
): Date {
  const [hStr, mStr, sStr] = hhmmss.split(':');
  const h = Number(hStr);
  const m = Number(mStr ?? '0');
  const s = Number(sStr ?? '0');
  const y = dateInMosqueTz.getUTCFullYear();
  const mo = dateInMosqueTz.getUTCMonth();
  const d = dateInMosqueTz.getUTCDate();

  // Initial guess: treat wall components as UTC.
  let guess = Date.UTC(y, mo, d, h, m, s);
  // Two-pass correction for the offset of `timezone` at that instant.
  for (let i = 0; i < 2; i++) {
    const offsetMs = tzOffsetMs(new Date(guess), timezone);
    guess = Date.UTC(y, mo, d, h, m, s) - offsetMs;
  }
  return new Date(guess);
}

// Offset of `timezone` from UTC at instant `at`, in milliseconds.
function tzOffsetMs(at: Date, timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour') === 24 ? 0 : get('hour'),
    get('minute'),
    get('second'),
  );
  return asUtc - at.getTime();
}

// Build a "local-Y-M-D" Date (as UTC midnight) for the given target ISO date.
// Used purely as a key for weekday + window checks.
export function isoDateToLocalKey(isoDate: string): Date {
  return new Date(parseIsoDate(isoDate));
}

export type ComputeIqamahArgs = {
  rules: ReadonlyArray<IqamahRule>;
  prayer: PrayerName;
  dateIso: string;        // YYYY-MM-DD in mosque-local calendar
  adhanUtc: Date;         // Adhan time as a UTC instant (from calculatePrayerTimes)
  timezone: string;       // mosque IANA TZ
};

export function computeIqamahUtc(args: ComputeIqamahArgs): Date | null {
  const localKey = isoDateToLocalKey(args.dateIso);
  const rule = pickRuleFor(args.rules, args.prayer, localKey);
  if (!rule) return null;
  if (rule.mode === 'offset' && rule.offsetMinutes != null) {
    return new Date(args.adhanUtc.getTime() + rule.offsetMinutes * 60_000);
  }
  if (rule.mode === 'fixed' && rule.fixedTime) {
    return wallTimeInTimezoneToUtc(localKey, rule.fixedTime, args.timezone);
  }
  return null;
}

// ============================================================================
// Per-day overrides
// ============================================================================

export type PrayerOverride = {
  id: string;
  onDate: string;                 // YYYY-MM-DD (mosque-local)
  prayer: PrayerName;
  adhanTime: string | null;       // HH:MM[:SS] mosque-local
  iqamahTime: string | null;      // HH:MM[:SS] mosque-local
  note: Record<string, string> | null;
};

export function findOverride(
  overrides: ReadonlyArray<PrayerOverride>,
  prayer: PrayerName,
  dateIso: string,
): PrayerOverride | null {
  return (
    overrides.find((o) => o.prayer === prayer && o.onDate === dateIso) ?? null
  );
}

export function applyAdhanOverride(
  override: PrayerOverride | null,
  dateIso: string,
  timezone: string,
  fallbackUtc: Date,
): Date {
  if (!override || !override.adhanTime) return fallbackUtc;
  return wallTimeInTimezoneToUtc(isoDateToLocalKey(dateIso), override.adhanTime, timezone);
}

export function applyIqamahOverride(
  override: PrayerOverride | null,
  dateIso: string,
  timezone: string,
  fallbackUtc: Date | null,
): Date | null {
  if (override && override.iqamahTime) {
    return wallTimeInTimezoneToUtc(isoDateToLocalKey(dateIso), override.iqamahTime, timezone);
  }
  return fallbackUtc;
}
