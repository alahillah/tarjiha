import { useEffect, useMemo, useState } from 'react';

import {
  applyAdhanOverride,
  applyIqamahOverride,
  calculatePrayerTimes,
  computeIqamahUtc,
  findOverride,
  isoDateToLocalKey,
  pickRuleFor,
  type AsrSchool,
  type CalcMethod,
  type DailyPrayerTimes,
  type IqamahRule,
  type PrayerName,
  type PrayerOverride,
} from '@tarjiha/core';

import { addDaysIso, todayIsoInTimezone } from '@/lib/datetime';

export type PrayerKey = keyof DailyPrayerTimes;

export type PrayerRow = {
  key: PrayerKey;
  /** Display label — 'jumuah' replaces 'dhuhr' on Fridays with Jumu'ah rules. */
  labelKey: PrayerKey | 'jumuah';
  /** Which iqamah rule set this row reads/edits (undefined = sunrise). */
  iqamahKey: PrayerName | undefined;
  date: Date;
  iqamah: Date | null;
  overridden: boolean;
};

export type NextInfo = PrayerRow & { tomorrow: boolean };

export type Countdown = { h: number; m: number };

export type PrayerScheduleInput = {
  lat: number;
  lng: number;
  timezone: string;
  calcMethod: CalcMethod;
  asrSchool: AsrSchool;
  fajrAngle?: number | null;
  ishaAngle?: number | null;
  iqamahRules?: readonly IqamahRule[];
  overrides?: readonly PrayerOverride[];
};

export type PrayerSchedule = {
  /** Ticks once a minute so countdowns/next-row stay fresh. */
  now: Date;
  /** The six adhan rows (Fajr…Isha) with iqamah + override metadata. */
  rows: PrayerRow[];
  /** Key of today's next prayer, or null if all of today's have passed. */
  nextKey: PrayerKey | null;
  /** The next prayer to come — rolls over to tomorrow's Fajr post-Isha. */
  nextRow: NextInfo | null;
  /** Hours/minutes until `nextRow`, clamped to ≥1m; null once it's due. */
  nextCountdown: Countdown | null;
};

const PRAYER_ORDER: readonly PrayerKey[] = [
  'fajr',
  'sunrise',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

// Sunrise is not a prayer for Iqamah purposes.
const IQAMAH_PRAYERS: Record<string, PrayerName | undefined> = {
  fajr: 'fajr',
  dhuhr: 'dhuhr',
  asr: 'asr',
  maghrib: 'maghrib',
  isha: 'isha',
};

/**
 * Single source of truth for the home/prayer screens' time computation. This is
 * the exact logic previously inlined in `PrayerTimesCard`, extracted verbatim so
 * the Horizon hero and the detail-screen table render identical adhan/iqamah/
 * Jumu'ah/post-Isha values. Pure inputs in, derived schedule out.
 */
export function usePrayerSchedule(input: PrayerScheduleInput): PrayerSchedule {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const { rows, nextKey, nextRow } = useMemo(() => {
    const dateIso = todayIsoInTimezone(input.timezone);
    const calcInput = {
      lat: input.lat,
      lng: input.lng,
      calcMethod: input.calcMethod,
      asrSchool: input.asrSchool,
      fajrAngle: input.fajrAngle ?? undefined,
      ishaAngle: input.ishaAngle ?? undefined,
    };
    const times = calculatePrayerTimes({ ...calcInput, date: dateIso });
    const rules = input.iqamahRules ?? [];
    const overrides = input.overrides ?? [];
    // Friday in the mosque's calendar: a Jumu'ah rule/override takes over the
    // Dhuhr row (label + iqamah). Without one, the regular Dhuhr rule applies.
    const localKey = isoDateToLocalKey(dateIso);
    const useJumuah =
      input.iqamahRules != null &&
      localKey.getUTCDay() === 5 &&
      (pickRuleFor(rules, 'jumuah', localKey) != null ||
        findOverride(overrides, 'jumuah', dateIso) != null);
    const rs: PrayerRow[] = PRAYER_ORDER.map((k) => {
      const baseAdhan = times[k];
      const iqamahKey = k === 'dhuhr' && useJumuah ? 'jumuah' : IQAMAH_PRAYERS[k];
      const ov = iqamahKey ? findOverride(overrides, iqamahKey, dateIso) : null;
      const adhan = iqamahKey
        ? applyAdhanOverride(ov, dateIso, input.timezone, baseAdhan)
        : baseAdhan;
      let iqamah: Date | null = null;
      if (iqamahKey) {
        const ruleIqamah = computeIqamahUtc({
          rules,
          prayer: iqamahKey,
          dateIso,
          adhanUtc: adhan,
          timezone: input.timezone,
        });
        iqamah = applyIqamahOverride(ov, dateIso, input.timezone, ruleIqamah);
      }
      return {
        key: k,
        labelKey: iqamahKey === 'jumuah' ? 'jumuah' : k,
        iqamahKey,
        date: adhan,
        iqamah,
        overridden: ov != null,
      };
    });
    const todayNext = rs.find((r) => r.date.getTime() > now.getTime()) ?? null;
    let next: NextInfo | null = todayNext ? { ...todayNext, tomorrow: false } : null;
    if (!next) {
      // Everything today has passed (post-Isha) — count down to tomorrow's Fajr.
      const tomorrowIso = addDaysIso(dateIso, 1);
      const tTimes = calculatePrayerTimes({ ...calcInput, date: tomorrowIso });
      const ov = findOverride(overrides, 'fajr', tomorrowIso);
      const adhan = applyAdhanOverride(ov, tomorrowIso, input.timezone, tTimes.fajr);
      const ruleIqamah = computeIqamahUtc({
        rules,
        prayer: 'fajr',
        dateIso: tomorrowIso,
        adhanUtc: adhan,
        timezone: input.timezone,
      });
      next = {
        key: 'fajr',
        labelKey: 'fajr',
        iqamahKey: 'fajr',
        date: adhan,
        iqamah: applyIqamahOverride(ov, tomorrowIso, input.timezone, ruleIqamah),
        overridden: ov != null,
        tomorrow: true,
      };
    }
    return { rows: rs, nextKey: todayNext?.key ?? null, nextRow: next };
  }, [
    input.lat,
    input.lng,
    input.timezone,
    input.calcMethod,
    input.asrSchool,
    input.fajrAngle,
    input.ishaAngle,
    input.iqamahRules,
    input.overrides,
    now,
  ]);

  const nextCountdown = useMemo<Countdown | null>(() => {
    if (!nextRow) return null;
    const ms = nextRow.date.getTime() - now.getTime();
    if (ms <= 0) return null;
    // Clamp to ≥1 so the banner never reads "in 0m" in the final minute.
    const totalMin = Math.max(1, Math.floor(ms / 60000));
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return { h, m };
  }, [nextRow, now]);

  return { now, rows, nextKey, nextRow, nextCountdown };
}
