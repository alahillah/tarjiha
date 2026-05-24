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
  const monthName = get('month');
  // Use locale-independent 'en' formatter for numeric values to avoid Arabic-Indic
  // numerals (١٢٣) which are not matched by \d and cause parseInt to return NaN.
  const numParts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  }).formatToParts(date);
  const numGet = (t: string) => numParts.find((p) => p.type === t)?.value ?? '0';
  const day = parseInt(numGet('day'), 10);
  const month = parseInt(numGet('month'), 10);
  const year = parseInt(numGet('year'), 10);
  return { day, month, year, monthName };
}
