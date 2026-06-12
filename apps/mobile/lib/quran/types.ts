/**
 * Types for the self-hosted Quran content bundles published by
 * scripts/quran/ (see scripts/quran/README.md for the pipeline).
 *
 * Bundle parsing is gated on `schemaVersion` — bump SUPPORTED_SCHEMA_VERSION
 * in lib/quran/manifest.ts in lockstep with scripts/quran/config.mjs when the
 * shape changes.
 */

/** One word of qpc-hafs script text. `m` marks the end-of-ayah number glyph. */
export type MushafWord = { k: string; x: string; m?: boolean };

export type MushafLine =
  | { n: number; t: 'surah_name'; surah: number }
  | { n: number; t: 'basmallah' }
  | { n: number; t: 'ayah'; c?: boolean; w: MushafWord[] };

export type PageMarkKind = 'juz' | 'hizb' | 'rub' | 'sajdah';
export type PageMark = { line: number; kind: PageMarkKind; n: number };

export type PageData = {
  p: number;
  juz: number;
  /** Surahs with words on this page. */
  su: number[];
  lines: MushafLine[];
  marks?: PageMark[];
};

export type ChapterBundle = {
  chapter: number;
  pageStart: number;
  pageEnd: number;
  pages: PageData[];
};

export type TranslationBundle = {
  key: string;
  name: string;
  language: string;
  direction: 'ltr' | 'rtl';
  /** verse key ("2:255") → translation text */
  verses: Record<string, string>;
};

/** Per surah: [[ayah, fromMs, toMs], …] within the surah's gapless file. */
export type SegmentsBundle = {
  reciter: string;
  surahs: Record<string, [number, number, number][]>;
};

export type ManifestChapter = {
  id: number;
  file: string;
  bytes: number;
  sha256: string;
  pageStart: number;
  pageEnd: number;
};

export type ManifestTranslation = {
  key: string;
  language: string;
  direction: 'ltr' | 'rtl';
  name: string;
  file: string;
  bytes: number;
  sha256: string;
};

export type ReciterSurahAudio = {
  id: number;
  url: string;
  bytes: number;
  durationMs: number;
};

export type ManifestReciter = {
  key: string;
  name: string;
  segmentsFile: string;
  segmentsBytes: number;
  segmentsSha256: string;
  surahs: ReciterSurahAudio[];
};

export type QuranManifest = {
  schemaVersion: number;
  contentVersion: string;
  /** Versioned, immutable path prefix inside the bucket (e.g. "v/2026-06-12.1"). */
  base: string;
  layout: { source: string; pages: number; linesPerPage: number; script: string };
  chapters: ManifestChapter[];
  translations: ManifestTranslation[];
  reciters: ManifestReciter[];
  juzPages: { juz: number; page: number }[];
};

export type LastRead = { page: number; surah: number; ayah: number; updatedAt: number };
export type Bookmark = { key: string; page: number; createdAt: number };

export type QuranReadingTheme = 'auto' | 'light' | 'sepia' | 'dark';

export type QuranSettings = {
  readingTheme: QuranReadingTheme;
  fontScale: number;
  translationKey: string | null;
  reciter: string;
};

export const surahOfKey = (key: string): number => Number(key.split(':')[0]);
export const ayahOfKey = (key: string): number => Number(key.split(':')[1]);

export const TOTAL_MUSHAF_PAGES = 604;
