# Hosting the Tarjiha app on the web (Cloudflare Pages)

The mobile app (`apps/mobile`) is an Expo / React Native app. It also targets
**web** via `react-native-web`, so it can be exported as a static SPA and hosted
on **Cloudflare Pages** — the same Cloudflare account that hosts `tarjiha.com`
(billing-web).

This is the *web build of the real app*, not a separate marketing site. Most of
the app works in a browser; a few device-only features degrade (see
[Web limitations](#web-limitations)).

## Build pipeline

```bash
pnpm --filter @tarjiha/mobile build:web   # → apps/mobile/dist
```

This runs `expo export --platform web`, producing a single-page app in
`apps/mobile/dist/` (`index.html` shell + the `_expo/` JS bundle + `assets/`).
`apps/mobile/public/` is copied to the output root, so
[`public/_redirects`](../apps/mobile/public/_redirects) ships the SPA fallback
(`/* /index.html 200`) that lets every route (e.g. `/feed`, `/mosque/<id>`)
resolve client-side.

> `app.json` sets `web.output: "single"` (SPA), **not** `"static"`. Static mode
> server-renders every route in Node at build time, which runs `lib/supabase.ts`
> → the Supabase realtime client → a `WebSocket` global that doesn't exist on
> Node < 22, crashing the build. SPA mode skips Node rendering entirely and is
> the correct mode for this client/native-heavy app.

`dist/` is gitignored — Cloudflare rebuilds it in CI on every push.

## Cloudflare Pages — Git auto-deploy setup

In the Cloudflare dashboard: **Workers & Pages → Create → Pages → Connect to
Git**, pick this repo, then set:

| Setting | Value |
| --- | --- |
| Project name | `tarjiha-app` (gives `tarjiha-app.pages.dev`) |
| Production branch | `main` |
| Framework preset | **None** |
| Build command | `pnpm --filter @tarjiha/mobile build:web` |
| Build output directory | `apps/mobile/dist` |
| Deploy command | **(leave empty)** |
| Root directory | *(leave as repo root `/`)* |

> ⚠️ **Create a _Pages_ project, not a _Worker_.** This is a static SPA — Pages
> uploads the output directory directly. A Worker project runs `npx wrangler
> deploy`, which is wrong here (no Worker entrypoint) and also forces Node ≥ 22.

### Common mistakes (these caused the first failed build)

- **Don't use `pnpm run build`** as the build command. That's `turbo run build`,
  and only `billing-web` has a `build` task — it builds the wrong app and never
  produces `apps/mobile/dist`. Use the `--filter ... build:web` command above.
- **No deploy command.** If the project runs `npx wrangler deploy`, you created a
  Worker, not a Pages site. Recreate it as Pages.

### Environment variables

Add these under **Settings → Environment variables** for **both** Production and
Preview. `EXPO_PUBLIC_*` values are inlined into the JS bundle **at build time**,
so they must be present when Cloudflare builds — set them *before* triggering a
build. If they're missing, the build logs warn
`EXPO_PUBLIC_SUPABASE_URL ... is not set` and the deployed app can't reach
Supabase. Copy the values from your local `apps/mobile/.env` (they are all
client-safe — anon key, public URLs).

Build toolchain:

| Variable | Value |
| --- | --- |
| `NODE_VERSION` | `20` |
| `PNPM_VERSION` | `9` |

App config (from `apps/mobile/.env`):

| Variable | Required | Notes |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | ✅ | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Public anon key |
| `EXPO_PUBLIC_MAP_STYLE_URL` | ✅ | MapLibre style (defaults to OpenFreeMap) |
| `EXPO_PUBLIC_ADHKAR_AUDIO_BASE` | optional | Adhkar recitation bucket |
| `EXPO_PUBLIC_QURAN_CONTENT_BASE` | optional | Quran content bucket |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | optional | Needed only for Google sign-in on web |
| `EXPO_PUBLIC_BILLING_URL` | optional | Pro upgrade link (defaults to tarjiha.com) |

### Supabase Auth — add the web origin

Once the site is live, add its origin to Supabase **Auth → URL Configuration →
Redirect URLs** (e.g. `https://tarjiha-app.pages.dev/**` and any custom domain),
or email-code / OAuth sign-in from the browser will be rejected.

### Custom domain (optional, later)

Pages → the project → **Custom domains** → add e.g. `app.tarjiha.com`. Since the
DNS zone is already on Cloudflare, the CNAME is created automatically.

## Web limitations

These rely on native device APIs and are already guarded with
`Platform.OS` checks, so they degrade gracefully instead of crashing:

- **Qibla compass** — works on mobile browsers via the Web `DeviceOrientation`
  API (`webkitCompassHeading` on iOS Safari); desktop browsers have no
  magnetometer, so it can't point.
- **Prayer notifications** — local scheduled + proximity-geofenced reminders are
  not possible in a browser (no reliable background scheduling / geofencing).
  Prayer times still display in-app; background reminders stay native-only.
- **Background location follow-me** — native-only.
- **Native map picker** — uses MapLibre (`MapPicker.web.tsx`) on web instead of
  `react-native-maps`.

## Notes

- Local `wrangler` CLI is currently broken on the dev machine (corrupted
  `workerd` native binary in `node_modules`). It does **not** affect this
  Git-based deploy (Cloudflare builds in its own CI), but it does block local
  `wrangler` commands and the `billing-web` CLI deploy — fix with a clean
  reinstall of the `workerd` package when convenient.
</content>
</invoke>
