import bundledFatiha from '@/data/quran/chapter-001.json';
import bundledFatihaTranslations from '@/data/quran/fatiha-translations.json';
import quranNav from '@/data/quran/nav.json';
import { chapterFile, segmentsFile, translationFile } from '@/lib/quran/paths';
import type {
  ChapterBundle,
  PageData,
  SegmentsBundle,
  TranslationBundle,
} from '@/lib/quran/types';
import { ayahOfKey, surahOfKey } from '@/lib/quran/types';

/**
 * In-memory access layer over downloaded chapter bundles (plus the bundled
 * Fatiha). Module-level singleton, no React. Chapter JSON is parsed lazily
 * and kept in a small LRU; the download manager calls invalidate* after
 * writes/removals.
 */

const MAX_CACHED_CHAPTERS = 8;

type SurahPageRange = {
  id: number;
  /** First page the surah covers — may be the page that only carries its
   *  ornamental banner (shared with the previous surah's last verses). */
  pageStart: number;
  pageEnd: number;
  /** First page bearing an actual verse of the surah. Equals pageStart except
   *  for the 18 surahs whose banner sits at the foot of the previous page. */
  versePage: number;
};

/** Static facts emitted by the content pipeline — available offline, always. */
export const SURAH_PAGES = quranNav.surahPages as SurahPageRange[];
export const JUZ_PAGES = quranNav.juzPages as { juz: number; page: number }[];

const chapterCache = new Map<number, ChapterBundle>();
const pageIndexCache = new Map<number, Map<number, PageData>>();
const ayahPageCache = new Map<number, Map<string, number>>();
const translationCache = new Map<string, TranslationBundle>();
const segmentsCache = new Map<string, SegmentsBundle>();

function lruTouch(chapter: number, bundle: ChapterBundle) {
  chapterCache.delete(chapter);
  chapterCache.set(chapter, bundle);
  while (chapterCache.size > MAX_CACHED_CHAPTERS) {
    const oldest = chapterCache.keys().next().value as number;
    chapterCache.delete(oldest);
    pageIndexCache.delete(oldest);
    ayahPageCache.delete(oldest);
  }
}

export function pageRangeForSurah(surah: number): SurahPageRange | null {
  return SURAH_PAGES.find((s) => s.id === surah) ?? null;
}

/**
 * Page to open when the reader jumps to a surah: the first page bearing its
 * verses, so e.g. tapping An-Nisa lands on its opening verses (page 77) rather
 * than the previous page that only carries its banner under Ali 'Imran's end.
 * (`versePage` falls back to `pageStart` for older bundles without the field.)
 */
export function pageForSurah(surah: number): number {
  const range = pageRangeForSurah(surah);
  return range?.versePage ?? range?.pageStart ?? 1;
}

export function pageForJuz(juz: number): number {
  return JUZ_PAGES.find((j) => j.juz === juz)?.page ?? 1;
}

export function juzForPage(page: number): number {
  let juz = 1;
  for (const j of JUZ_PAGES) {
    if (j.page <= page) juz = j.juz;
    else break;
  }
  return juz;
}

/** Surahs whose bundle covers this page (boundary pages belong to several). */
export function chaptersForPage(page: number): number[] {
  return SURAH_PAGES.filter((s) => page >= s.pageStart && page <= s.pageEnd).map((s) => s.id);
}

export function isChapterDownloaded(chapter: number): boolean {
  if (chapter === 1) return true;
  try {
    return chapterFile(chapter).exists;
  } catch {
    return false;
  }
}

export async function loadChapter(chapter: number): Promise<ChapterBundle | null> {
  const cachedBundle = chapterCache.get(chapter);
  if (cachedBundle) {
    lruTouch(chapter, cachedBundle);
    return cachedBundle;
  }
  let bundle: ChapterBundle | null = null;
  if (chapter === 1) {
    bundle = bundledFatiha as ChapterBundle;
  } else {
    try {
      const file = chapterFile(chapter);
      if (!file.exists) return null;
      bundle = JSON.parse(await file.text()) as ChapterBundle;
    } catch {
      return null;
    }
  }
  if (bundle) lruTouch(chapter, bundle);
  return bundle;
}

function pageIndexFor(chapter: number, bundle: ChapterBundle): Map<number, PageData> {
  let index = pageIndexCache.get(chapter);
  if (!index) {
    index = new Map(bundle.pages.map((p) => [p.p, p]));
    pageIndexCache.set(chapter, index);
  }
  return index;
}

/**
 * Resolve a mushaf page from any downloaded chapter covering it (boundary
 * pages are duplicated into both neighbors, so any copy is complete).
 * Returns 'missing' when no covering chapter is downloaded.
 */
export async function getPage(page: number): Promise<PageData | 'missing'> {
  const candidates = chaptersForPage(page);
  // Prefer already-cached chapters, then the bundled Fatiha, then disk.
  const ordered = [
    ...candidates.filter((c) => chapterCache.has(c)),
    ...candidates.filter((c) => !chapterCache.has(c)),
  ];
  for (const chapter of ordered) {
    if (!isChapterDownloaded(chapter)) continue;
    const bundle = await loadChapter(chapter);
    if (!bundle) continue;
    const data = pageIndexFor(chapter, bundle).get(page);
    if (data) return data;
  }
  return 'missing';
}

/** First page showing the given ayah, scanning the surah's bundle. */
export async function pageForAyah(surah: number, ayah: number): Promise<number | null> {
  let index = ayahPageCache.get(surah);
  if (!index) {
    const bundle = await loadChapter(surah);
    if (!bundle) return null;
    index = new Map<string, number>();
    for (const page of bundle.pages) {
      for (const line of page.lines) {
        if (line.t !== 'ayah') continue;
        for (const word of line.w) {
          if (!index.has(word.k)) index.set(word.k, page.p);
        }
      }
    }
    ayahPageCache.set(surah, index);
  }
  return index.get(`${surah}:${ayah}`) ?? null;
}

/** First verse key on a page (for last-read bookkeeping). */
export function firstVerseOfPage(data: PageData): { surah: number; ayah: number } {
  for (const line of data.lines) {
    if (line.t === 'ayah' && line.w.length > 0) {
      const key = line.w[0].k;
      return { surah: surahOfKey(key), ayah: ayahOfKey(key) };
    }
  }
  return { surah: data.su[0] ?? 1, ayah: 1 };
}

export function isTranslationDownloaded(key: string): boolean {
  try {
    return translationFile(key).exists;
  } catch {
    return false;
  }
}

/**
 * Full translation bundle if downloaded; otherwise a Fatiha-only slice from
 * the bundled assets (so the bundled surah always has translations).
 */
export async function loadTranslation(key: string): Promise<TranslationBundle | null> {
  const cachedTr = translationCache.get(key);
  if (cachedTr) return cachedTr;
  try {
    const file = translationFile(key);
    if (file.exists) {
      const bundle = JSON.parse(await file.text()) as TranslationBundle;
      translationCache.set(key, bundle);
      return bundle;
    }
  } catch {
    // fall through to bundled slice
  }
  const slices = bundledFatihaTranslations as Record<string, Record<string, string>>;
  const slice = slices[key];
  if (!slice) return null;
  return { key, name: key, language: key.split('.')[0], direction: 'ltr', verses: slice };
}

export async function loadSegments(reciter: string): Promise<SegmentsBundle | null> {
  const cachedSeg = segmentsCache.get(reciter);
  if (cachedSeg) return cachedSeg;
  try {
    const file = segmentsFile(reciter);
    if (!file.exists) return null;
    const bundle = JSON.parse(await file.text()) as SegmentsBundle;
    segmentsCache.set(reciter, bundle);
    return bundle;
  } catch {
    return null;
  }
}

export function invalidateChapter(chapter: number) {
  chapterCache.delete(chapter);
  pageIndexCache.delete(chapter);
  ayahPageCache.delete(chapter);
}

export function invalidateTranslation(key: string) {
  translationCache.delete(key);
}

export function invalidateSegments(reciter: string) {
  segmentsCache.delete(reciter);
}

export function invalidateAll() {
  chapterCache.clear();
  pageIndexCache.clear();
  ayahPageCache.clear();
  translationCache.clear();
  segmentsCache.clear();
}
