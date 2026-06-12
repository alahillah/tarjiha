#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Step 3 of the Quran content pipeline: publish dist/ to the public `quran`
 * Supabase Storage bucket.
 *
 * Layout in the bucket:
 *   manifest.json                    (mutable pointer, 1h cache, upsert)
 *   v/<contentVersion>/text/…        (immutable, 1y cache)
 *   v/<contentVersion>/translations/…
 *   v/<contentVersion>/segments/…
 *
 * Requires:
 *   SUPABASE_URL              - project URL
 *   SUPABASE_SERVICE_ROLE_KEY - service-role key (NOT the anon key)
 *
 * Run: node scripts/quran/upload.mjs
 *
 * Then set in apps/mobile/.env:
 *   EXPO_PUBLIC_QURAN_CONTENT_BASE=https://<project>.supabase.co/storage/v1/object/public/quran
 */

import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createClient } from '@supabase/supabase-js';

import { BUCKET } from './config.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in env.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

async function ensureBucket() {
  const { data: existing, error } = await supabase.storage.getBucket(BUCKET);
  if (error && error.message !== 'Bucket not found') {
    throw new Error(`getBucket failed: ${error.message}`);
  }
  if (!existing) {
    const { error: createErr } = await supabase.storage.createBucket(BUCKET, { public: true });
    if (createErr) throw new Error(`createBucket failed: ${createErr.message}`);
    console.log(`Bucket "${BUCKET}" created.`);
  } else {
    console.log(`Bucket "${BUCKET}" exists.`);
  }
}

async function upload(dest, body, { mutable = false } = {}) {
  const { error } = await supabase.storage.from(BUCKET).upload(dest, body, {
    contentType: 'application/json',
    upsert: mutable,
    cacheControl: mutable ? '3600' : '31536000',
  });
  if (error) {
    // Immutable versioned files already present are fine (resumed run).
    if (!mutable && /already exists/i.test(error.message)) return 'skip';
    throw new Error(`upload ${dest}: ${error.message}`);
  }
  return 'ok';
}

async function main() {
  const manifest = JSON.parse(await readFile(path.join(DIST, 'manifest.json'), 'utf8'));
  await ensureBucket();

  let uploaded = 0;
  let skipped = 0;
  for (const sub of ['text', 'translations', 'segments']) {
    const files = (await readdir(path.join(DIST, sub))).filter((f) => f.endsWith('.json')).sort();
    for (const f of files) {
      const body = await readFile(path.join(DIST, sub, f));
      const dest = `${manifest.base}/${sub}/${f}`;
      const result = await upload(dest, body);
      if (result === 'skip') skipped += 1;
      else uploaded += 1;
      if ((uploaded + skipped) % 25 === 0) console.log(`  ${uploaded + skipped} files …`);
    }
  }

  // Manifest last — readers never see a version whose files aren't in place.
  await upload('manifest.json', await readFile(path.join(DIST, 'manifest.json')), { mutable: true });
  console.log(`Done: ${uploaded} uploaded, ${skipped} already present, manifest -> ${manifest.base}`);
}

await main();
