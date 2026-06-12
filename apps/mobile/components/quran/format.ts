import type { MushafWord } from '@/lib/quran/types';

export const LINES_PER_MUSHAF_PAGE = 15;

/**
 * Font sizing heuristics for justified mushaf lines. The base size is tuned
 * for a typical full line (~40 base letters); rare dense lines (the dataset
 * max is 53, page 37) compress slightly — like tight calligraphy in print —
 * via a per-line shrink so they never overflow.
 */
export const EM_PER_LETTER = 0.52;
export const COMFORT_LINE_LETTERS = 40;

// Combining marks / tajweed annotations excluded from line-mass estimates.
const MARKS_RE = /[ً-ٰٟۖ-ۜ۟-۪ۨ-ۭ]/g;

export function lineLetterMass(words: MushafWord[]): number {
  let total = 0;
  for (const w of words) total += w.x.replace(MARKS_RE, '').length;
  return total;
}

/** Largest font size at which a line of `mass` letters fits `maxWidth`. */
export function fittedFontSize(baseFontSize: number, mass: number, maxWidth: number): number {
  if (mass <= 0) return baseFontSize;
  return Math.min(baseFontSize, maxWidth / (mass * EM_PER_LETTER));
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

const ARABIC_INDIC = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** Mushaf chrome (page numbers, juz labels) uses Arabic-Indic digits like the print. */
export function toArabicIndicDigits(n: number): string {
  return String(n)
    .split('')
    .map((d) => ARABIC_INDIC[Number(d)] ?? d)
    .join('');
}
