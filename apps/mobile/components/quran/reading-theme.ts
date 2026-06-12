import type { UnistylesThemes } from 'react-native-unistyles';

import type { QuranReadingTheme } from '@/lib/quran/types';

/**
 * Reader-local palettes. 'auto' follows the app theme; 'sepia' is the
 * mushaf-cream reading mode. Kept out of @tarjiha/ui on purpose — these
 * colors only exist inside the Quran reader.
 */

export type ReadingPalette = {
  /** Page background. */
  page: string;
  /** Quranic text ink. */
  ink: string;
  /** Muted chrome text (page numbers, corner labels). */
  muted: string;
  /** Ayah-number marker glyphs and medallions. */
  marker: string;
  /** Highlighted-ayah word background. */
  highlight: string;
  /** Hairline separators / ornament strokes. */
  line: string;
  /** Overlay chrome background. */
  chrome: string;
  /** True when the palette is dark (drives StatusBar style). */
  dark: boolean;
};

const LIGHT: ReadingPalette = {
  page: '#fbfaf7',
  ink: '#1a1c1b',
  muted: '#8a8577',
  marker: '#0f7d5e',
  highlight: 'rgba(15, 125, 94, 0.14)',
  line: '#e5e1d4',
  chrome: 'rgba(251, 250, 247, 0.96)',
  dark: false,
};

const SEPIA: ReadingPalette = {
  page: '#f8f1e3',
  ink: '#3b3429',
  muted: '#9c8f74',
  marker: '#8a6d2f',
  highlight: 'rgba(138, 109, 47, 0.16)',
  line: '#e7dcc3',
  chrome: 'rgba(248, 241, 227, 0.96)',
  dark: false,
};

const DARK: ReadingPalette = {
  page: '#15171a',
  ink: '#e8e6e1',
  muted: '#787d75',
  marker: '#4eb13f',
  highlight: 'rgba(78, 177, 63, 0.20)',
  line: '#2a2d2b',
  chrome: 'rgba(21, 23, 26, 0.96)',
  dark: true,
};

export function readingPalette(
  preference: QuranReadingTheme,
  appTheme: keyof UnistylesThemes | string,
): ReadingPalette {
  switch (preference) {
    case 'light':
      return LIGHT;
    case 'sepia':
      return SEPIA;
    case 'dark':
      return DARK;
    case 'auto':
    default:
      return appTheme === 'dark' ? DARK : LIGHT;
  }
}
