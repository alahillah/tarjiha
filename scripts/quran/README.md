# Quran content pipeline

Generates and publishes the self-hosted Quran bundles the mobile app downloads
(mushaf pages in qpc-hafs script, translations, audio catalog + ayah timings).
One-time/ops scripts — the app never calls quran.com APIs at runtime.

## Why these sources

QUL (qul.tarteel.ai) exports require a login session, so the pipeline stages the
same upstream data from the public quran.com v4 / QDC endpoints instead:

- Mushaf layout + words: `verses/by_page/{1..604}` with `text_qpc_hafs` +
  `line_number` word fields. This is the 604-page / 15-line Madani layout that
  matches the KFGQPC UthmanicHafs font already bundled in the app.
- Translations: Saheeh International (#20, en), Fatah Muhammad Jalandhari (#234, ur).
- Audio: QDC gapless chapter recitations with per-ayah `verse_timings` —
  Mahmoud Khalil Al-Husary (#6), AbdulBaset AbdulSamad Murattal (#2). Audio MP3s
  stay hosted on download.quranicaudio.com; we publish only their URLs/timings.

All ids/versions live in `config.mjs`. Bump `CONTENT_VERSION` for every
regeneration; bump `SCHEMA_VERSION` only when the JSON shape changes (the app
gates parsing on it).

## Run order

```sh
# 1. Stage upstream data into .cache/ (idempotent, resumable, ~950 requests)
node scripts/quran/download-sources.mjs

# 2. Build dist/ bundles + validate (604x15 geometry, 6236 ayat, font coverage)
#    --emit-bundled also refreshes the committed in-app assets:
#    apps/mobile/data/quran/{chapter-001.json,fatiha-translations.json,nav.json}
node scripts/quran/build-bundles.mjs --emit-bundled

# 3. Publish to the public `quran` Supabase Storage bucket
SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/quran/upload.mjs
```

Then make sure `apps/mobile/.env` has:

```
EXPO_PUBLIC_QURAN_CONTENT_BASE=https://<project>.supabase.co/storage/v1/object/public/quran
```

## Bucket layout

```
manifest.json            mutable pointer (1h cache) — uploaded last
v/<contentVersion>/      immutable bundles (1y cache)
  text/001.json …        per-surah page bundles (whole pages, boundary pages
                         duplicated into both neighbors)
  translations/<key>.json
  segments/<reciter>.json  [[ayah, fromMs, toMs], …] per surah
```

`build-bundles.mjs` prints a review list of surah-final lines it flagged as
centered (vs justified) — eyeball those against a printed Madani mushaf after
a regeneration, and tune `CENTER_LAST_LINE_RATIO` in config.mjs if needed.
