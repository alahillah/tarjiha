#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Step 2 of the Quran content pipeline: turn the staged sources in .cache/
 * into the published bundle set in dist/, with hard validation.
 *
 * Outputs (dist/):
 *   manifest.json                     version, file inventory, audio catalog
 *   text/001.json … 114.json          per-surah mushaf page bundles
 *   translations/<key>.json           whole-Quran translation maps
 *   segments/<reciter>.json           per-ayah audio timings
 *
 * With --emit-bundled, also writes the in-app static assets:
 *   apps/mobile/data/quran/chapter-001.json        (Fatiha, instant offline)
 *   apps/mobile/data/quran/fatiha-translations.json
 *   apps/mobile/data/quran/nav.json                (surah/juz → page facts)
 *
 * Run: node scripts/quran/build-bundles.mjs [--emit-bundled]
 */

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BUCKET,
  CENTER_LAST_LINE_RATIO,
  CONTENT_VERSION,
  LINES_PER_PAGE,
  MUSHAF_ID,
  NO_BASMALAH,
  ORNAMENTAL_PAGES,
  RECITERS,
  SCHEMA_VERSION,
  TOTAL_PAGES,
  TOTAL_VERSES,
  TRANSLATIONS,
} from './config.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(ROOT, '.cache');
const DIST = path.join(ROOT, 'dist');
const REPO = path.resolve(ROOT, '..', '..');
const APP_DATA = path.join(REPO, 'apps', 'mobile', 'data', 'quran');
const FONT = path.join(REPO, 'apps', 'mobile', 'assets', 'fonts', 'UthmanicHafs1Ver18.ttf');

const EMIT_BUNDLED = process.argv.includes('--emit-bundled');

function assert(cond, msg) {
  if (!cond) throw new Error(`VALIDATION FAILED: ${msg}`);
}

const linesOnPage = () => LINES_PER_PAGE;

const surahOf = (key) => Number(key.split(':')[0]);
const ayahOf = (key) => Number(key.split(':')[1]);

// Combining marks / tajweed annotations stripped when estimating line "mass".
const MARKS_RE = /[ً-ٰٟۖ-ۜ۟-۪ۨ-ࣰۭ-ࣿ]/g;
const letterMass = (words) =>
  words.reduce((sum, w) => sum + w.x.replace(MARKS_RE, '').length, 0);

// ---------------------------------------------------------------------------
// 1. Load pages → per-page line map + ordered verse metadata
// ---------------------------------------------------------------------------

async function loadPages() {
  /** @type {Map<number, Map<number, {k:string,x:string,m?:boolean}[]>>} */
  const pageLines = new Map();
  /** @type {Map<string, {juz:number,hizb:number,rub:number,sajdah:boolean,page:number,line:number}>} */
  const verseMeta = new Map();

  for (let p = 1; p <= TOTAL_PAGES; p += 1) {
    const raw = JSON.parse(
      await readFile(path.join(CACHE, 'pages', `${String(p).padStart(3, '0')}.json`), 'utf8'),
    );
    const lines = new Map();
    const verses = [...raw.verses].sort(
      (a, b) => surahOf(a.verse_key) - surahOf(b.verse_key) || ayahOf(a.verse_key) - ayahOf(b.verse_key),
    );
    for (const v of verses) {
      const words = [...v.words]
        .filter((w) => w.page_number === p)
        .sort((a, b) => a.position - b.position);
      for (const w of words) {
        assert(
          typeof w.text_qpc_hafs === 'string' && w.text_qpc_hafs.length > 0,
          `${v.verse_key} word ${w.position}: empty qpc_hafs text`,
        );
        assert(
          w.line_number >= 1 && w.line_number <= linesOnPage(p),
          `${v.verse_key}: line ${w.line_number} out of range on page ${p}`,
        );
        const entry = { k: v.verse_key, x: w.text_qpc_hafs };
        if (w.char_type_name === 'end') entry.m = true;
        if (!lines.has(w.line_number)) lines.set(w.line_number, []);
        lines.get(w.line_number).push(entry);
      }
      if (words.length > 0 && !verseMeta.has(v.verse_key)) {
        verseMeta.set(v.verse_key, {
          juz: v.juz_number,
          hizb: v.hizb_number,
          rub: v.rub_el_hizb_number,
          sajdah: v.sajdah_number != null,
          page: p,
          line: words[0].line_number,
        });
      }
    }
    pageLines.set(p, lines);
  }

  assert(verseMeta.size === TOTAL_VERSES, `expected ${TOTAL_VERSES} verses, got ${verseMeta.size}`);
  return { pageLines, verseMeta };
}

// ---------------------------------------------------------------------------
// 2. Assign wordless slots to surah_name / basmallah lines
// ---------------------------------------------------------------------------

function assignHeaders(pageLines, verseMeta) {
  /** @type {Map<string, {t:'surah_name'|'basmallah', surah:number}>} key "p:l" */
  const headerSlots = new Map();
  const slotKey = (p, l) => `${p}:${l}`;

  // Global reading-order slot list with word presence.
  const slots = [];
  for (let p = 1; p <= TOTAL_PAGES; p += 1) {
    for (let l = 1; l <= linesOnPage(p); l += 1) {
      slots.push({ p, l, hasWords: pageLines.get(p).has(l) });
    }
  }
  const slotIndex = new Map(slots.map((s, i) => [slotKey(s.p, s.l), i]));

  for (let surah = 1; surah <= 114; surah += 1) {
    const first = verseMeta.get(`${surah}:1`);
    assert(first, `missing first verse of surah ${surah}`);
    const firstIdx = slotIndex.get(slotKey(first.page, first.line));
    const expectBasmalah = !NO_BASMALAH.has(surah);

    // The wordless slot(s) immediately preceding the first word slot.
    let i = firstIdx - 1;
    const preceding = [];
    while (i >= 0 && !slots[i].hasWords && !headerSlots.has(slotKey(slots[i].p, slots[i].l))) {
      preceding.unshift(slots[i]);
      i -= 1;
    }
    const needed = expectBasmalah ? 2 : 1;
    assert(
      preceding.length >= needed,
      `surah ${surah}: expected ${needed} header line(s) before ${first.page}:${first.line}, found ${preceding.length}`,
    );
    const mine = preceding.slice(-needed);
    headerSlots.set(slotKey(mine[0].p, mine[0].l), { t: 'surah_name', surah });
    if (expectBasmalah) headerSlots.set(slotKey(mine[1].p, mine[1].l), { t: 'basmallah', surah });
  }

  // Every wordless slot must now be accounted for — except the decorative
  // blank lines on the two ornamental opening pages (frame area).
  for (const s of slots) {
    if (!s.hasWords && !ORNAMENTAL_PAGES.has(s.p)) {
      assert(
        headerSlots.has(slotKey(s.p, s.l)),
        `unassigned wordless slot at page ${s.p} line ${s.l}`,
      );
    }
  }
  const names = [...headerSlots.values()].filter((h) => h.t === 'surah_name').length;
  const basmalahs = [...headerSlots.values()].filter((h) => h.t === 'basmallah').length;
  assert(names === 114, `expected 114 surah_name lines, got ${names}`);
  assert(basmalahs === 112, `expected 112 basmallah lines, got ${basmalahs}`);
  return headerSlots;
}

// ---------------------------------------------------------------------------
// 3. Marks: juz / hizb-quarter / sajdah medallions
// ---------------------------------------------------------------------------

function computeMarks(verseMeta) {
  /** @type {Map<number, {line:number,kind:string,n:number}[]>} page → marks */
  const marks = new Map();
  const push = (page, mark) => {
    if (!marks.has(page)) marks.set(page, []);
    marks.get(page).push(mark);
  };

  let prev = { juz: 1, rub: 1 };
  const ordered = [...verseMeta.entries()].sort(
    (a, b) => surahOf(a[0]) - surahOf(b[0]) || ayahOf(a[0]) - ayahOf(b[0]),
  );
  for (const [key, m] of ordered) {
    if (m.juz !== prev.juz) {
      push(m.page, { line: m.line, kind: 'juz', n: m.juz });
    } else if (m.rub !== prev.rub) {
      // Quarter position within the hizb: 0=hizb start, 1=rub', 2=nisf, 3=3/4
      const q = (m.rub - 1) % 4;
      push(m.page, { line: m.line, kind: q === 0 ? 'hizb' : 'rub', n: q === 0 ? Math.ceil(m.rub / 4) : q });
    }
    if (m.sajdah) push(m.page, { line: m.line, kind: 'sajdah', n: ayahOf(key) });
    prev = { juz: m.juz, rub: m.rub };
  }
  return marks;
}

// ---------------------------------------------------------------------------
// 4. Page objects (lines fully typed + centering)
// ---------------------------------------------------------------------------

function buildPageObjects(pageLines, verseMeta, headerSlots, marks) {
  const centeredReview = [];
  /** surah → {page,line} of the last line holding its words */
  const lastLineOfSurah = new Map();
  for (let p = 1; p <= TOTAL_PAGES; p += 1) {
    for (const [l, words] of pageLines.get(p)) {
      for (const w of words) {
        lastLineOfSurah.set(surahOf(w.k), { page: p, line: l });
      }
    }
  }

  const pages = new Map();
  for (let p = 1; p <= TOTAL_PAGES; p += 1) {
    const lineMap = pageLines.get(p);
    const lines = [];
    const ayahMasses = [];
    for (let l = 1; l <= linesOnPage(p); l += 1) {
      if (lineMap.has(l)) ayahMasses.push(letterMass(lineMap.get(l)));
    }
    const sorted = [...ayahMasses].sort((a, b) => a - b);
    const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;

    let firstVerseKey = null;
    for (let l = 1; l <= linesOnPage(p); l += 1) {
      const header = headerSlots.get(`${p}:${l}`);
      if (header) {
        lines.push(
          header.t === 'surah_name'
            ? { n: l, t: 'surah_name', surah: header.surah }
            : { n: l, t: 'basmallah' },
        );
        continue;
      }
      const words = lineMap.get(l);
      if (!words && ORNAMENTAL_PAGES.has(p)) continue; // decorative blank line
      assert(words, `page ${p} line ${l}: neither words nor header`);
      if (!firstVerseKey) firstVerseKey = words[0].k;
      const line = { n: l, t: 'ayah', w: words };

      const isOrnamental = ORNAMENTAL_PAGES.has(p);
      const lastWord = words[words.length - 1];
      const surahEnd = lastLineOfSurah.get(surahOf(lastWord.k));
      const isSurahFinalLine = surahEnd.page === p && surahEnd.line === l;
      if (isOrnamental) {
        line.c = true;
      } else if (isSurahFinalLine && median > 0 && letterMass(words) < median * CENTER_LAST_LINE_RATIO) {
        line.c = true;
        centeredReview.push(`page ${p} line ${l} (end of surah ${surahOf(lastWord.k)}, mass ${letterMass(words)}/${median})`);
      }
      lines.push(line);
    }

    const su = [...new Set(lines.filter((x) => x.t === 'ayah').flatMap((x) => x.w.map((w) => surahOf(w.k))))];
    const juz = verseMeta.get(firstVerseKey).juz;
    const page = { p, juz, su, lines };
    const pageMarks = marks.get(p);
    if (pageMarks?.length) page.marks = pageMarks;
    pages.set(p, page);
  }
  return { pages, centeredReview };
}

// ---------------------------------------------------------------------------
// 5. Font coverage check (parse TTF cmap, formats 4 and 12)
// ---------------------------------------------------------------------------

async function loadFontCoverage() {
  const buf = await readFile(FONT);
  const numTables = buf.readUInt16BE(4);
  let cmapOffset = -1;
  for (let i = 0; i < numTables; i += 1) {
    const rec = 12 + i * 16;
    if (buf.toString('latin1', rec, rec + 4) === 'cmap') {
      cmapOffset = buf.readUInt32BE(rec + 8);
      break;
    }
  }
  assert(cmapOffset >= 0, 'font: no cmap table');
  const n = buf.readUInt16BE(cmapOffset + 2);
  let best = -1;
  let bestScore = -1;
  for (let i = 0; i < n; i += 1) {
    const rec = cmapOffset + 4 + i * 8;
    const platform = buf.readUInt16BE(rec);
    const encoding = buf.readUInt16BE(rec + 2);
    const offset = buf.readUInt32BE(rec + 4);
    const format = buf.readUInt16BE(cmapOffset + offset);
    const score = format === 12 ? 2 : format === 4 ? 1 : 0;
    if ((platform === 3 || platform === 0) && score > bestScore) {
      best = cmapOffset + offset;
      bestScore = score;
    }
  }
  assert(best >= 0, 'font: no usable cmap subtable');
  const format = buf.readUInt16BE(best);
  const covered = new Set();
  if (format === 4) {
    const segCount = buf.readUInt16BE(best + 6) / 2;
    const endBase = best + 14;
    const startBase = endBase + segCount * 2 + 2;
    for (let s = 0; s < segCount; s += 1) {
      const end = buf.readUInt16BE(endBase + s * 2);
      const start = buf.readUInt16BE(startBase + s * 2);
      if (start === 0xffff) continue;
      for (let c = start; c <= end; c += 1) covered.add(c);
    }
  } else if (format === 12) {
    const nGroups = buf.readUInt32BE(best + 12);
    for (let g = 0; g < nGroups; g += 1) {
      const rec = best + 16 + g * 12;
      const start = buf.readUInt32BE(rec);
      const end = buf.readUInt32BE(rec + 4);
      for (let c = start; c <= end; c += 1) covered.add(c);
    }
  } else {
    throw new Error(`font: unsupported cmap format ${format}`);
  }
  return covered;
}

function checkFontCoverage(pages, covered) {
  const used = new Map(); // codepoint → sample
  for (const page of pages.values()) {
    for (const line of page.lines) {
      if (line.t !== 'ayah') continue;
      for (const w of line.w) {
        for (const ch of w.x) {
          const cp = ch.codePointAt(0);
          if (!used.has(cp)) used.set(cp, w.x);
        }
      }
    }
  }
  const missing = [];
  for (const [cp, sample] of used) {
    if (!covered.has(cp)) missing.push({ cp, sample });
  }
  console.log(`Font coverage: ${used.size} unique codepoints in qpc-hafs text`);
  if (missing.length) {
    for (const m of missing) {
      console.error(`  MISSING U+${m.cp.toString(16).toUpperCase().padStart(4, '0')} (in "${m.sample}")`);
    }
    throw new Error(`font is missing ${missing.length} codepoint(s) used by the text`);
  }
  console.log('  all codepoints covered by UthmanicHafs1Ver18.ttf ✓');
}

// ---------------------------------------------------------------------------
// 6. Translations & segments
// ---------------------------------------------------------------------------

const FOOTNOTE_RE = /<sup[^>]*>.*?<\/sup>/g;

async function buildTranslations(orderedVerseKeys) {
  const out = [];
  for (const t of TRANSLATIONS) {
    const raw = JSON.parse(await readFile(path.join(CACHE, 'translations', `${t.key}.json`), 'utf8'));
    assert(
      raw.translations.length === TOTAL_VERSES,
      `${t.key}: expected ${TOTAL_VERSES} verses, got ${raw.translations.length}`,
    );
    const verses = {};
    raw.translations.forEach((row, i) => {
      const text = row.text.replace(FOOTNOTE_RE, '').replace(/\s+/g, ' ').trim();
      assert(text.length > 0, `${t.key} ${orderedVerseKeys[i]}: empty translation`);
      verses[orderedVerseKeys[i]] = text;
    });
    out.push({ meta: t, bundle: { key: t.key, name: t.name, language: t.language, direction: t.direction, verses } });
  }
  return out;
}

async function buildAudio(verseMeta) {
  const reciters = [];
  for (const r of RECITERS) {
    const surahs = [];
    const segments = {};
    for (let c = 1; c <= 114; c += 1) {
      const raw = JSON.parse(
        await readFile(path.join(CACHE, 'audio', r.key, `${String(c).padStart(3, '0')}.json`), 'utf8'),
      );
      assert(raw.audio_url?.startsWith('https://'), `${r.key} ${c}: bad audio url`);
      const timings = raw.verse_timings.map((vt) => [
        ayahOf(vt.verse_key),
        Math.max(0, Math.round(vt.timestamp_from)),
        Math.round(vt.timestamp_to),
      ]);
      const versesInChapter = [...verseMeta.keys()].filter((k) => surahOf(k) === c).length;
      assert(
        timings.length === versesInChapter,
        `${r.key} ${c}: ${timings.length} timings for ${versesInChapter} verses`,
      );
      for (let i = 1; i < timings.length; i += 1) {
        assert(timings[i][0] === timings[i - 1][0] + 1, `${r.key} ${c}: non-sequential ayah timings`);
        assert(timings[i][1] >= timings[i - 1][1], `${r.key} ${c}: non-monotonic timings`);
      }
      segments[c] = timings;
      surahs.push({
        id: c,
        url: raw.audio_url,
        bytes: raw.bytes,
        durationMs: Math.round(raw.duration),
      });
    }
    reciters.push({ meta: r, surahs, segments: { reciter: r.key, surahs: segments } });
  }
  return reciters;
}

// ---------------------------------------------------------------------------
// 7. Emit dist/ + manifest (+ optional in-app assets)
// ---------------------------------------------------------------------------

const sha256 = (s) => createHash('sha256').update(s).digest('hex');

async function writeJson(file, value) {
  const text = JSON.stringify(value);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
  return { bytes: Buffer.byteLength(text), sha256: sha256(text) };
}

async function main() {
  console.log('Loading staged pages …');
  const { pageLines, verseMeta } = await loadPages();
  const headerSlots = assignHeaders(pageLines, verseMeta);
  const marks = computeMarks(verseMeta);
  const { pages, centeredReview } = buildPageObjects(pageLines, verseMeta, headerSlots, marks);

  // Stats for reader font sizing.
  let longest = { mass: 0, where: '' };
  for (const page of pages.values()) {
    for (const line of page.lines) {
      if (line.t !== 'ayah' || ORNAMENTAL_PAGES.has(page.p)) continue;
      const mass = letterMass(line.w);
      if (mass > longest.mass) longest = { mass, where: `page ${page.p} line ${line.n}` };
    }
  }
  console.log(`Longest justified line: ${longest.mass} letters (${longest.where})`);
  console.log(`Centered surah-final lines (${centeredReview.length}) — review against print:`);
  for (const row of centeredReview.slice(0, 200)) console.log(`  ${row}`);

  console.log('Checking font coverage …');
  checkFontCoverage(pages, await loadFontCoverage());

  // Chapter page ranges: include header lines (a surah's header can sit at the
  // bottom of the previous surah's final page).
  const chapterRange = new Map();
  for (let s = 1; s <= 114; s += 1) chapterRange.set(s, { start: Infinity, end: 0 });
  for (const [slotK, h] of headerSlots) {
    const p = Number(slotK.split(':')[0]);
    const r = chapterRange.get(h.surah);
    r.start = Math.min(r.start, p);
    r.end = Math.max(r.end, p);
  }
  for (const [key, m] of verseMeta) {
    const r = chapterRange.get(surahOf(key));
    r.start = Math.min(r.start, m.page);
    r.end = Math.max(r.end, m.page);
  }
  // A verse's words can flow onto the next page; widen ranges via word lines.
  for (const [p, lineMap] of pageLines) {
    for (const words of lineMap.values()) {
      for (const w of words) {
        const r = chapterRange.get(surahOf(w.k));
        r.start = Math.min(r.start, p);
        r.end = Math.max(r.end, p);
      }
    }
  }

  const orderedVerseKeys = [...verseMeta.keys()].sort(
    (a, b) => surahOf(a) - surahOf(b) || ayahOf(a) - ayahOf(b),
  );

  console.log('Building translations …');
  const translations = await buildTranslations(orderedVerseKeys);
  console.log('Building audio catalog …');
  const audio = await buildAudio(verseMeta);

  console.log('Writing dist/ …');
  const manifest = {
    schemaVersion: SCHEMA_VERSION,
    contentVersion: CONTENT_VERSION,
    base: `v/${CONTENT_VERSION}`,
    bucket: BUCKET,
    generatedAt: new Date().toISOString(),
    layout: {
      source: `qdc-mushaf-${MUSHAF_ID}`,
      pages: TOTAL_PAGES,
      linesPerPage: LINES_PER_PAGE,
      script: 'qpc-hafs',
    },
    chapters: [],
    translations: [],
    reciters: [],
    juzPages: [],
  };

  // Juz start pages (juz 1 starts on page 1).
  const juzPage = new Map([[1, 1]]);
  for (const [key, m] of verseMeta) {
    void key;
    if (!juzPage.has(m.juz)) juzPage.set(m.juz, m.page);
  }
  manifest.juzPages = [...juzPage.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([juz, page]) => ({ juz, page }));
  assert(manifest.juzPages.length === 30, 'expected 30 juz');

  for (let s = 1; s <= 114; s += 1) {
    const r = chapterRange.get(s);
    const bundle = {
      chapter: s,
      pageStart: r.start,
      pageEnd: r.end,
      pages: [],
    };
    for (let p = r.start; p <= r.end; p += 1) bundle.pages.push(pages.get(p));
    const file = `text/${String(s).padStart(3, '0')}.json`;
    const info = await writeJson(path.join(DIST, file), bundle);
    // First page carrying an actual verse of this surah — differs from
    // pageStart for the surahs whose banner sits at the foot of the previous
    // page (so the reader can open on the verses, not the shared banner page).
    let versePage = r.start;
    outer: for (const pg of bundle.pages) {
      for (const line of pg.lines) {
        if (line.t === 'ayah' && line.w.some((w) => surahOf(w.k) === s)) {
          versePage = pg.p;
          break outer;
        }
      }
    }
    manifest.chapters.push({ id: s, file, ...info, pageStart: r.start, pageEnd: r.end, versePage });
  }

  for (const t of translations) {
    const file = `translations/${t.meta.key}.json`;
    const info = await writeJson(path.join(DIST, file), t.bundle);
    manifest.translations.push({
      key: t.meta.key,
      language: t.meta.language,
      direction: t.meta.direction,
      name: t.meta.name,
      file,
      ...info,
    });
  }

  for (const r of audio) {
    const file = `segments/${r.meta.key}.json`;
    const info = await writeJson(path.join(DIST, file), r.segments);
    manifest.reciters.push({
      key: r.meta.key,
      name: r.meta.name,
      segmentsFile: file,
      segmentsBytes: info.bytes,
      segmentsSha256: info.sha256,
      surahs: r.surahs,
    });
  }

  await writeJson(path.join(DIST, 'manifest.json'), manifest);
  const totalTextBytes = manifest.chapters.reduce((a, c) => a + c.bytes, 0);
  console.log(`  ${manifest.chapters.length} chapters, ${(totalTextBytes / 1024 / 1024).toFixed(2)} MB text total`);

  if (EMIT_BUNDLED) {
    console.log('Emitting in-app static assets …');
    await mkdir(APP_DATA, { recursive: true });
    const fatiha = JSON.parse(await readFile(path.join(DIST, 'text/001.json'), 'utf8'));
    await writeFile(path.join(APP_DATA, 'chapter-001.json'), JSON.stringify(fatiha));
    const fatihaTr = {};
    for (const t of translations) {
      fatihaTr[t.meta.key] = Object.fromEntries(
        Object.entries(t.bundle.verses).filter(([k]) => surahOf(k) === 1),
      );
    }
    await writeFile(path.join(APP_DATA, 'fatiha-translations.json'), JSON.stringify(fatihaTr));
    const surahPages = manifest.chapters.map((c) => ({
      id: c.id,
      pageStart: c.pageStart,
      pageEnd: c.pageEnd,
      versePage: c.versePage,
    }));
    await writeFile(
      path.join(APP_DATA, 'nav.json'),
      JSON.stringify({ juzPages: manifest.juzPages, surahPages }),
    );
  }

  console.log('\nDone. Next: SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/quran/upload.mjs');
}

await main();
