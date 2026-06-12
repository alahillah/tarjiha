#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Step 1 of the Quran content pipeline: stage all upstream data into
 * scripts/quran/.cache/ so build-bundles.mjs can run offline and
 * deterministically.
 *
 * Fetches (public endpoints, build-time only):
 *   - 604 mushaf pages (word-level qpc-hafs text + line numbers)
 *   - 2 whole-Quran translations
 *   - 2 reciters x 114 chapters of gapless audio metadata + ayah timings
 *   - HEAD byte sizes for every audio file
 *
 * Idempotent: existing cache files are skipped. Re-run after a failure to
 * resume. ~950 requests total, sequentially with a small delay.
 *
 * Run: node scripts/quran/download-sources.mjs
 */

import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { API, RECITERS, TRANSLATIONS, TOTAL_PAGES } from './config.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(ROOT, '.cache');

const DELAY_MS = 80;
const RETRIES = 4;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function fetchJson(url) {
  let lastErr;
  for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      const backoff = 500 * 2 ** attempt;
      console.warn(`    retry ${attempt + 1}/${RETRIES} after ${backoff}ms (${err.message})`);
      await sleep(backoff);
    }
  }
  throw new Error(`Failed after ${RETRIES} retries: ${url} (${lastErr?.message})`);
}

async function headBytes(url) {
  for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
    const res = await fetch(url, { method: 'HEAD' });
    if (res.ok) {
      const len = Number(res.headers.get('content-length'));
      if (Number.isFinite(len) && len > 0) return len;
    }
    await sleep(500 * 2 ** attempt);
  }
  throw new Error(`HEAD failed: ${url}`);
}

async function stagePages() {
  const dir = path.join(CACHE, 'pages');
  await mkdir(dir, { recursive: true });
  console.log('Staging 604 mushaf pages …');
  for (let p = 1; p <= TOTAL_PAGES; p += 1) {
    const file = path.join(dir, `${String(p).padStart(3, '0')}.json`);
    if (await exists(file)) continue;
    const first = await fetchJson(API.versesByPage(p));
    const verses = [...first.verses];
    // per_page=50 covers every real page, but honor pagination defensively.
    let next = first.pagination?.next_page;
    while (next) {
      const more = await fetchJson(API.versesByPagePaged(p, next));
      verses.push(...more.verses);
      next = more.pagination?.next_page;
    }
    await writeFile(file, JSON.stringify({ verses }));
    if (p % 50 === 0) console.log(`  page ${p}/${TOTAL_PAGES}`);
    await sleep(DELAY_MS);
  }
  console.log('  pages staged.');
}

async function stageTranslations() {
  const dir = path.join(CACHE, 'translations');
  await mkdir(dir, { recursive: true });
  for (const t of TRANSLATIONS) {
    const file = path.join(dir, `${t.key}.json`);
    if (await exists(file)) continue;
    console.log(`Staging translation ${t.key} (#${t.apiId}) …`);
    const json = await fetchJson(API.translation(t.apiId));
    if (!Array.isArray(json.translations) || json.translations.length === 0) {
      throw new Error(`translation ${t.key}: empty response`);
    }
    await writeFile(file, JSON.stringify(json));
    await sleep(DELAY_MS);
  }
  console.log('  translations staged.');
}

async function stageAudio() {
  for (const r of RECITERS) {
    const dir = path.join(CACHE, 'audio', r.key);
    await mkdir(dir, { recursive: true });
    console.log(`Staging audio metadata for ${r.key} (#${r.apiId}) …`);
    for (let c = 1; c <= 114; c += 1) {
      const file = path.join(dir, `${String(c).padStart(3, '0')}.json`);
      if (await exists(file)) continue;
      const json = await fetchJson(API.chapterAudio(r.apiId, c));
      const audio = json.audio_files?.[0];
      if (!audio?.audio_url || !Array.isArray(audio.verse_timings)) {
        throw new Error(`${r.key} chapter ${c}: missing audio_url or verse_timings`);
      }
      audio.bytes = await headBytes(audio.audio_url);
      await writeFile(file, JSON.stringify(audio));
      if (c % 20 === 0) console.log(`  ${r.key} ${c}/114`);
      await sleep(DELAY_MS);
    }
  }
  console.log('  audio metadata staged.');
}

await stagePages();
await stageTranslations();
await stageAudio();
console.log(`\nAll sources staged in ${CACHE}`);
console.log('Next: node scripts/quran/build-bundles.mjs');
