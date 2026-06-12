/**
 * Single source of truth for the Quran content pipeline.
 *
 * Content is sourced at BUILD TIME from the public quran.com v4 / QDC APIs
 * (same upstream data as QUL, whose direct exports require a login session).
 * The app never talks to these APIs — it only downloads the bundles this
 * pipeline publishes to our own Supabase Storage bucket.
 */

// Bump on every regeneration that changes published content.
export const CONTENT_VERSION = '2026-06-12.1';

// Bump only when the bundle JSON shape changes (the app gates parsing on it).
export const SCHEMA_VERSION = 1;

export const BUCKET = 'quran';

/**
 * QDC mushaf id 5 = "KFGQPC HAFS": the text-based 604-page / 15-line layout
 * designed for the single KFGQPC Uthmanic Hafs font the app bundles.
 * Pinning the id keeps verse->page grouping and word line/page fields on the
 * SAME layout (the un-pinned v4 endpoint mixes two layouts and loses
 * boundary verses).
 */
export const MUSHAF_ID = 5;

export const API = {
  // Word-level mushaf layout + qpc-hafs script text, per page.
  versesByPage: (page) =>
    `https://api.qurancdn.com/api/qdc/verses/by_page/${page}?mushaf=${MUSHAF_ID}&words=true&word_fields=text_qpc_hafs,line_number,page_number&per_page=50`,
  versesByPagePaged: (page, apiPage) =>
    `https://api.qurancdn.com/api/qdc/verses/by_page/${page}?mushaf=${MUSHAF_ID}&words=true&word_fields=text_qpc_hafs,line_number,page_number&per_page=50&page=${apiPage}`,
  // Whole-Quran translation in one response.
  translation: (id) => `https://api.quran.com/api/v4/quran/translations/${id}`,
  // Gapless chapter audio + per-ayah verse_timings.
  chapterAudio: (reciterId, chapter) =>
    `https://api.qurancdn.com/api/qdc/audio/reciters/${reciterId}/audio_files?chapter=${chapter}&segments=true`,
};

export const TRANSLATIONS = [
  { key: 'en.sahih', apiId: 20, language: 'en', direction: 'ltr', name: 'Saheeh International' },
  { key: 'ur.jalandhari', apiId: 234, language: 'ur', direction: 'rtl', name: 'فتح محمد جالندھری' },
];

export const RECITERS = [
  { key: 'husary', apiId: 6, name: 'Mahmoud Khalil Al-Husary' },
  { key: 'abdulbasit', apiId: 2, name: 'AbdulBaset AbdulSamad (Murattal)' },
];

// Madani mushaf geometry (KFGQPC HAFS layout).
export const TOTAL_PAGES = 604;
export const TOTAL_VERSES = 6236;
export const LINES_PER_PAGE = 15;
// The two ornamental opening pages use the same 15-line grid but leave the
// upper lines blank for the decorative frame; their text lines are centered.
export const ORNAMENTAL_PAGES = new Set([1, 2]);

// Surahs whose basmalah is NOT a standalone line: 1 (it is ayah 1:1) and 9 (none).
export const NO_BASMALAH = new Set([1, 9]);

// A surah's final ayah line is rendered centered (as in print) when its
// letter mass is below this fraction of the page's median ayah line.
export const CENTER_LAST_LINE_RATIO = 0.6;
