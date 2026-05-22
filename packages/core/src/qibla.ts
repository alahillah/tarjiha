// Tarjiha — Qibla bearing + Hijri date helpers (pure, no deps)

// Kaaba coordinates (decimal degrees)
export const KAABA_LAT = 21.422487;
export const KAABA_LNG = 39.826206;

const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;

// Great-circle initial bearing from (lat,lng) to Mecca, normalised to [0, 360).
export function qiblaBearing(lat: number, lng: number): number {
  const φ1 = rad(lat);
  const φ2 = rad(KAABA_LAT);
  const Δλ = rad(KAABA_LNG - lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  const θ = Math.atan2(y, x);
  return (deg(θ) + 360) % 360;
}

// Haversine distance to the Kaaba in kilometres.
export function distanceToKaabaKm(lat: number, lng: number): number {
  const R = 6371;
  const dLat = rad(KAABA_LAT - lat);
  const dLng = rad(KAABA_LNG - lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat)) * Math.cos(rad(KAABA_LAT)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export type HijriDate = { day: number; month: number; year: number; monthName: string };

// Uses the Umm al-Qura calendar via Intl — supported on iOS/Android/Web modern runtimes.
export function toHijri(date = new Date(), locale = 'en'): HijriDate {
  const parts = new Intl.DateTimeFormat(`${locale}-u-ca-islamic-umalqura`, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const day = parseInt(get('day'), 10);
  const monthName = get('month');
  const yearStr = get('year').replace(/[^\d]/g, '');
  const year = parseInt(yearStr, 10);
  // Derive month number from a numeric formatter (locale-independent).
  const numParts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
    month: 'numeric',
  }).formatToParts(date);
  const month = parseInt(numParts.find((p) => p.type === 'month')?.value ?? '0', 10);
  return { day, month, year, monthName };
}
