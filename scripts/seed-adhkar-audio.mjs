#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Seeds the `adhkar-audio` Supabase Storage bucket with recitations
 * downloaded from hisnmuslim.com (Sheikh Sa'id ibn Wahf al-Qahtani).
 *
 * One-time admin script. Requires:
 *   SUPABASE_URL              - project URL (e.g. https://xxx.supabase.co)
 *   SUPABASE_SERVICE_ROLE_KEY - service-role key (NOT the anon key)
 *
 * Run:
 *   node scripts/seed-adhkar-audio.mjs
 *
 * After it finishes, set in apps/mobile/.env:
 *   EXPO_PUBLIC_ADHKAR_AUDIO_BASE=https://<project>.supabase.co/storage/v1/object/public/adhkar-audio
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKET = 'adhkar-audio';
const RECITER = 'qahtani';

// All distinct hisnmuslim audio IDs referenced by data/adhkar-audio-map.ts
// (chapter 27 — morning + evening adhkar).
const AUDIO_IDS = [
  75, 76, 77, 78, 79, 82, 83, 84, 85, 86,
  87, 88, 90, 91, 93, 94, 96, 97, 98,
];

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in env.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

async function uploadOne(id) {
  const src = `https://www.hisnmuslim.com/audio/ar/${id}.mp3`;
  const dest = `${RECITER}/${id}.mp3`;

  process.stdout.write(`  ${id}.mp3 … `);
  const res = await fetch(src);
  if (!res.ok) {
    console.log(`SKIP (fetch ${res.status})`);
    return;
  }
  const buf = Buffer.from(await res.arrayBuffer());

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(dest, buf, {
      contentType: 'audio/mpeg',
      upsert: true,
      cacheControl: '31536000',
    });

  if (error) {
    console.log(`FAIL (${error.message})`);
    return;
  }
  console.log(`OK (${buf.length} bytes)`);
}

console.log(`Ensuring bucket "${BUCKET}" exists …`);
const { data: existing, error: listErr } = await supabase.storage.getBucket(BUCKET);
if (listErr && listErr.message !== 'Bucket not found') {
  console.error(`  getBucket failed: ${listErr.message}`);
  process.exit(1);
}
if (!existing) {
  const { error: createErr } = await supabase.storage.createBucket(BUCKET, {
    public: true,
  });
  if (createErr) {
    console.error(`  createBucket failed: ${createErr.message}`);
    process.exit(1);
  }
  console.log('  created.');
} else {
  console.log('  exists.');
}

console.log(`Uploading ${AUDIO_IDS.length} files to ${BUCKET}/${RECITER}/ …`);
for (const id of AUDIO_IDS) {
  // sequential to avoid hammering hisnmuslim.com
  // eslint-disable-next-line no-await-in-loop
  await uploadOne(id);
}
console.log('Done.');
