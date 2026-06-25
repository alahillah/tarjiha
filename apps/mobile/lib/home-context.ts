import type { NextInfo, PrayerKey, PrayerRow } from '@/hooks/use-prayer-schedule';

/**
 * Rule-based, on-device contextual engine for the Horizon hero. Two concerns:
 *  1. `resolvePhase` — maps the moment to a day-phase sky palette (the one
 *     luminous gradient), inspired by time-of-day sky tracking.
 *  2. `resolveHomeContext` — picks the single most relevant "present moment"
 *     the hero should answer (adhan→iqamah window, Ramadan iftar/suhoor,
 *     Jumuʿah, post-Isha, or the normal next-prayer), plus a travel flag.
 *
 * Everything is derived from times the user already trusts — no tracking,
 * no network, no clock beyond the device.
 */

export type DayPhase = 'night' | 'dawn' | 'morning' | 'afternoon' | 'goldenHour' | 'dusk';

export type PhaseVisual = {
  phase: DayPhase;
  /** Three hand-tuned stops, painted top-left → bottom-right. */
  gradient: readonly string[];
  /** Light tint for the progress ring + active markers on the gradient. */
  accent: string;
  /** Night phases render the faint girih constellation. */
  stars: boolean;
};

// Vibrancy is rationed to this one surface: brand-green by day, warm at the
// horizons, deep teal-green at night. A bottom scrim (applied in the hero)
// keeps white text at WCAG-AA across every blend.
const PHASES: Record<DayPhase, Omit<PhaseVisual, 'phase'>> = {
  night: { gradient: ['#07242f', '#0a3030', '#0d4233'], accent: '#5fd6a8', stars: true },
  dawn: { gradient: ['#1d2b50', '#544a82', '#c98a72'], accent: '#f2c79a', stars: true },
  morning: { gradient: ['#0c6a4f', '#108a64', '#3aa982'], accent: '#bdf0d6', stars: false },
  afternoon: { gradient: ['#0f7d5e', '#2f9e7a', '#74c0a0'], accent: '#eafff6', stars: false },
  goldenHour: { gradient: ['#0c6a4f', '#7e8a39', '#d9b24c'], accent: '#ffe9a8', stars: false },
  dusk: { gradient: ['#2a2a55', '#6e3f6a', '#c0693a'], accent: '#f3b58a', stars: true },
};

function rowMs(rows: PrayerRow[], key: PrayerKey): number | null {
  const r = rows.find((x) => x.key === key);
  return r ? r.date.getTime() : null;
}

function rowDate(rows: PrayerRow[], key: PrayerKey): Date | null {
  const r = rows.find((x) => x.key === key);
  return r ? r.date : null;
}

/** Maps the moment (vs. today's adhan times) to its day-phase sky palette. */
export function resolvePhase(now: Date, rows: PrayerRow[]): PhaseVisual {
  const t = now.getTime();
  const fajr = rowMs(rows, 'fajr');
  const sunrise = rowMs(rows, 'sunrise');
  const dhuhr = rowMs(rows, 'dhuhr');
  const asr = rowMs(rows, 'asr');
  const maghrib = rowMs(rows, 'maghrib');
  const isha = rowMs(rows, 'isha');

  let phase: DayPhase = 'morning';
  if (
    fajr != null &&
    sunrise != null &&
    dhuhr != null &&
    asr != null &&
    maghrib != null &&
    isha != null
  ) {
    if (t < fajr) phase = 'night';
    else if (t < sunrise) phase = 'dawn';
    else if (t < dhuhr) phase = 'morning';
    else if (t < asr) phase = 'afternoon';
    else if (t < maghrib) phase = 'goldenHour';
    else if (t < isha) phase = 'dusk';
    else phase = 'night';
  }
  return { phase, ...PHASES[phase] };
}

/** Clamped 0..1 progress of `now` through the [start, end] interval. */
export function ringProgress(
  nowMs: number,
  startMs: number | null,
  endMs: number | null,
): number {
  if (startMs == null || endMs == null || endMs <= startMs) return 0;
  return Math.max(0, Math.min(1, (nowMs - startMs) / (endMs - startMs)));
}

/** Most recent adhan boundary at/before `now` — the start of the current interval. */
export function previousBoundaryMs(nowMs: number, rows: PrayerRow[]): number | null {
  let best: number | null = null;
  for (const r of rows) {
    const ms = r.date.getTime();
    if (ms <= nowMs && (best == null || ms > best)) best = ms;
  }
  return best;
}

export type HomeContextMode = 'normal' | 'adhanWindow' | 'jumuah' | 'postIsha' | 'ramadan';

export type HomeContext = {
  mode: HomeContextMode;
  /** Present between a prayer's adhan and its iqamah (mosque sources). */
  adhanWindow: { labelKey: PrayerRow['labelKey']; prayerAt: Date; iqamahAt: Date } | null;
  /** Ramadan fast boundary the hero counts toward. */
  ramadan: { sub: 'iftar' | 'suhoor'; targetAt: Date } | null;
  /** Post-Isha → tomorrow's Fajr. */
  postIsha: { fajrAt: Date } | null;
  /** Device source while joined to mosques → show travel affordances. */
  traveling: boolean;
};

export type HomeContextInput = {
  now: Date;
  rows: PrayerRow[];
  nextRow: NextInfo | null;
  /** Device source while the user has joined mosques. */
  traveling: boolean;
  /** Hijri month (1–12) from the Umm al-Qura calendar; 9 = Ramadan. */
  hijriMonth: number;
  /** Exact next-day Fajr for the overnight Suhoor countdown (Ramadan only). */
  tomorrowFajrAt: Date | null;
};

/**
 * Picks the single most relevant context for the hero headline. Precedence is
 * deliberately "most present-moment first": a live adhan→iqamah window beats the
 * Ramadan fast clock, which beats Jumuʿah anticipation, which beats the calm
 * post-Isha night, which beats the everyday next-prayer countdown. Travel is an
 * orthogonal flag layered on whichever headline wins.
 */
export function resolveHomeContext(input: HomeContextInput): HomeContext {
  const { now, rows, nextRow, traveling, hijriMonth, tomorrowFajrAt } = input;
  const t = now.getTime();

  const blank = {
    adhanWindow: null,
    ramadan: null,
    postIsha: null,
    traveling,
  } as const;

  // 1) Live adhan → iqamah window (the "It's Maghrib · iqamah in 8 min" moment).
  const inWindow =
    rows.find((r) => r.iqamah != null && r.date.getTime() <= t && r.iqamah.getTime() > t) ?? null;
  if (inWindow && inWindow.iqamah) {
    return {
      ...blank,
      mode: 'adhanWindow',
      adhanWindow: { labelKey: inWindow.labelKey, prayerAt: inWindow.date, iqamahAt: inWindow.iqamah },
    };
  }

  // 2) Ramadan — flip to the iftar (daytime) / suhoor (overnight) clock.
  if (hijriMonth === 9) {
    const fajr = rowDate(rows, 'fajr');
    const maghrib = rowDate(rows, 'maghrib');
    if (fajr && maghrib && t >= fajr.getTime() && t < maghrib.getTime()) {
      return { ...blank, mode: 'ramadan', ramadan: { sub: 'iftar', targetAt: maghrib } };
    }
    const suhoorTarget =
      fajr && t < fajr.getTime()
        ? fajr
        : tomorrowFajrAt ?? (nextRow?.tomorrow ? nextRow.date : null);
    if (suhoorTarget) {
      return { ...blank, mode: 'ramadan', ramadan: { sub: 'suhoor', targetAt: suhoorTarget } };
    }
  }

  // 3) Jumuʿah anticipation (Friday, while Jumu'ah is still ahead).
  if (nextRow?.labelKey === 'jumuah') {
    return { ...blank, mode: 'jumuah' };
  }

  // 4) Post-Isha calm → tomorrow's Fajr.
  if (nextRow?.tomorrow) {
    return { ...blank, mode: 'postIsha', postIsha: { fajrAt: nextRow.date } };
  }

  // 5) Everyday next-prayer.
  return { ...blank, mode: 'normal' };
}
