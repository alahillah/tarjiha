/**
 * Prayer time calculation — thin wrapper around `adhan-js`.
 *
 * Maps Tarjiha's DB enums (`calc_method`, `asr_school`) onto `adhan`
 * CalculationParameters so the same code runs on the server (Edge Functions)
 * and the client (Expo).
 *
 * All returned Dates are UTC instants. Format with the mosque's IANA
 * timezone on the display side (e.g. with `Intl.DateTimeFormat`).
 */
import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  Madhab,
  PrayerTimes,
} from 'adhan';

export type CalcMethod =
  | 'muslim_world_league'
  | 'egyptian'
  | 'karachi'
  | 'umm_al_qura'
  | 'dubai'
  | 'qatar'
  | 'kuwait'
  | 'moonsighting_committee'
  | 'singapore'
  | 'turkey'
  | 'tehran'
  | 'north_america'
  | 'custom';

export type AsrSchool = 'standard' | 'hanafi';

export type DailyPrayerTimes = {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
};

export type PrayerCalcInput = {
  lat: number;
  lng: number;
  /** ISO date `YYYY-MM-DD` representing the calendar day in the mosque's timezone. */
  date: string;
  calcMethod: CalcMethod;
  asrSchool: AsrSchool;
  /** Optional manual overrides for Fajr/Isha angles (degrees) when calcMethod = 'custom'. */
  fajrAngle?: number;
  ishaAngle?: number;
};

function paramsFor(method: CalcMethod): CalculationParameters {
  switch (method) {
    case 'muslim_world_league':
      return CalculationMethod.MuslimWorldLeague();
    case 'egyptian':
      return CalculationMethod.Egyptian();
    case 'karachi':
      return CalculationMethod.Karachi();
    case 'umm_al_qura':
      return CalculationMethod.UmmAlQura();
    case 'dubai':
      return CalculationMethod.Dubai();
    case 'qatar':
      return CalculationMethod.Qatar();
    case 'kuwait':
      return CalculationMethod.Kuwait();
    case 'moonsighting_committee':
      return CalculationMethod.MoonsightingCommittee();
    case 'singapore':
      return CalculationMethod.Singapore();
    case 'turkey':
      return CalculationMethod.Turkey();
    case 'tehran':
      return CalculationMethod.Tehran();
    case 'north_america':
      return CalculationMethod.NorthAmerica();
    case 'custom':
      return CalculationMethod.Other();
    default: {
      const _exhaustive: never = method;
      void _exhaustive;
      return CalculationMethod.MuslimWorldLeague();
    }
  }
}

function parseIsoDate(iso: string): Date {
  // YYYY-MM-DD → local-midnight JS Date (year/month/day in runtime TZ).
  // adhan-js only uses year/month/day fields from this Date, so the runtime
  // timezone of the host doesn't affect output instants.
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) {
    throw new Error(`Invalid date '${iso}', expected YYYY-MM-DD`);
  }
  return new Date(y, m - 1, d);
}

export function calculatePrayerTimes(input: PrayerCalcInput): DailyPrayerTimes {
  const coords = new Coordinates(input.lat, input.lng);
  const params = paramsFor(input.calcMethod);
  params.madhab = input.asrSchool === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  if (input.calcMethod === 'custom') {
    if (typeof input.fajrAngle === 'number') params.fajrAngle = input.fajrAngle;
    if (typeof input.ishaAngle === 'number') params.ishaAngle = input.ishaAngle;
  }
  const pt = new PrayerTimes(coords, parseIsoDate(input.date), params);
  return {
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
  };
}

/**
 * Computes the next N days of prayer times (inclusive of `startDate`).
 * Useful for pre-scheduling local notifications.
 */
export function calculatePrayerTimesRange(
  input: Omit<PrayerCalcInput, 'date'> & { startDate: string; days: number }
): Array<{ date: string; times: DailyPrayerTimes }> {
  const out: Array<{ date: string; times: DailyPrayerTimes }> = [];
  const start = parseIsoDate(input.startDate);
  for (let i = 0; i < input.days; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    out.push({
      date: iso,
      times: calculatePrayerTimes({ ...input, date: iso }),
    });
  }
  return out;
}

/**
 * Format a UTC-instant Date in the given IANA timezone as HH:MM (24h).
 */
export function formatInTimezone(
  date: Date,
  timezone: string,
  locale = 'en-GB'
): string {
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: timezone,
  }).format(date);
}
