export const LINES_PER_MUSHAF_PAGE = 15;

/**
 * Font sizing for justified mushaf lines, derived from a CoreText measurement
 * of every line of the 604-page layout shaped with the bundled KFGQPC font
 * (8,801 full lines; widths in em = points per point of font size:
 * p50 16.1 · p75 17.3 · p90 18.4 · p99 20.3 · max 22.3).
 *
 * The page font is sized so a BASE_LINE_EM-wide line exactly fills the text
 * column (≈ the 77th percentile). Denser lines compress per-line to fit —
 * like the print's tighter calligraphy on crowded pages — and sparser lines
 * justify by stretching word gaps, which is how the print justifies too.
 * Per-line widths are measured at runtime (components/quran/line-metrics);
 * these constants only anchor the page-wide base size.
 */
export const BASE_LINE_EM = 17.4;

/** Space advance of the mushaf font (measured: 0.2197 em). */
export const SPACE_EM = 0.22;

/** Measured width of the qpc-hafs basmalah string (6.7295 em). */
export const BASMALAH_EM = 6.73;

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
