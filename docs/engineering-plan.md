# Tarjiha — Engineering Review & Improvement Plan

_Date: 2026-06-10. Scope: full monorepo — `apps/mobile`, `apps/billing-web`, `packages/*`, `supabase/*`, root tooling._

## Overall assessment

The codebase is in good shape for its age: consistent styling (unistyles in 71 files), RLS
enabled on all 26 tables, `SECURITY DEFINER` functions consistently pin `search_path`,
RPCs check auth and clamp limits, the Stripe webhook verifies signatures, secrets are kept
out of git, and the tricky timezone/prayer-time logic is well documented. The problems are
mostly **infrastructure debt** (broken lint, no tests, no CI gate), **type-safety bypasses**,
and a handful of **edge-function authorization gaps**.

---

## P0 — Broken or misleading today

### 1. `pnpm lint` fails for every package
ESLint v9.39 resolves workspace-wide (hoisted from the mobile app), but:
- Root `.eslintrc.cjs` is legacy format — ESLint 9 requires flat `eslint.config.js`.
- Package scripts use `eslint src --ext .ts,.tsx`; `--ext` was removed in v9.
- `@tarjiha/billing-web` uses `next lint` with no eslint installed.

Result: `core`, `i18n`, `ui`, `supabase`, `billing-web` all exit 2. Only `apps/mobile`
(own flat config) lints — 0 errors, 24 auto-fixable warnings.

**Fix:** one shared flat config in `packages/config` (export base + react + next variants),
delete `.eslintrc.cjs`, update package lint scripts to plain `eslint .`, run `--fix` once.

### 2. Pre-commit hook never runs
`.lintstagedrc.json` + husky `prepare` exist, but there is **no `.husky/pre-commit` file**
— lint-staged is configured and never invoked. Add the hook (and it would have caught #1).

### 3. No CI quality gate
The only workflow is `deploy-billing-web.yml` (deploy + billing-web typecheck). Nothing
runs lint/typecheck/format for mobile, packages, or SQL on PRs.

**Fix:** add `.github/workflows/ci.yml`: pnpm install → `turbo lint typecheck` →
`prettier --check` → (later) `turbo test`. Also fix the Node drift: `.nvmrc` says 20,
CI uses 22 — pick one.

### 4. Zero tests in the repo
`turbo test` is defined; no test runner or test file exists anywhere. The riskiest logic is
pure and trivially testable:
- `packages/core/iqamah.ts` — rule specificity ordering, weekday masks, `wallTimeInTimezoneToUtc` DST behaviour
- `packages/core/prayer.ts` + `qibla.ts`
- `apps/mobile/lib/schedule-sync.ts` — round-robin cap sharing, proximity gating (extract pure parts)
- `apps/mobile/lib/feed.ts` — `pickI18n`, `timeAgo`

**Fix:** add vitest to `packages/core` first (highest value/lowest cost), then mobile lib.
Target: every exported function in `packages/core` covered, including a DST-transition case.

---

## P1 — Security & correctness hardening

### 5. Edge functions are invocable by any authenticated user
Supabase's gateway JWT check passes for **any** valid project JWT (including the anon key),
and none of these functions check _who_ is calling:

| Function | Exposure | Fix |
|---|---|---|
| `prayer-scheduler` | Empty body → recompute **all mosques × up to 60 days** (cost/DoS). Clients legitimately call it via `refreshSchedule(mosqueId)`. | Require `mosqueId` unless caller presents the service key; optionally require a mosque-admin permission for on-demand refresh. |
| `push-dispatcher` | Anyone can trigger; **two concurrent runs send duplicate pushes** (rows are read `pending` and only updated after sending — no claim). | Restrict to service-role callers; claim rows atomically (`update … set status='processing' where id in (…) and status='pending' returning *`). |
| `feed-transcribe` | Arbitrary `answer_id` retries → repeated Groq API spend. | Restrict to service-role / shared internal secret (it's only ever called by the DB trigger). |
| `stripe-portal` | ✅ correctly gated via `billing.manage`. | — |

### 6. Checkout API trusts client-supplied `mosqueId`
`apps/billing-web/app/api/checkout/route.ts` lets anyone create a subscription attached to
any mosque (no ownership check, no UUID validation). Worst case is "someone pays for your
upgrade", but it also lets garbage `mosque_id`s flow into `subscriptions` via the webhook.
**Fix:** validate UUID format at minimum; ideally require a signed token from the app
(user opens checkout from the mosque admin screen they already authorize in) or verify
admin membership server-side before creating the session.

### 7. Push delivery is fire-and-forget
`push-dispatcher` records Expo **tickets** but never checks **receipts**, so
`DeviceNotRegistered` tokens are never pruned — the `devices` table accumulates dead
tokens and delivery rates degrade. Add a receipt-check pass (subsequent cron run) and
delete dead tokens.

### 8. Horizon-date inconsistency in `schedule-sync.ts`
`pickHorizonDates()` uses `toISOString()` (UTC calendar day) while `todayLocalIso()` uses
the device-local day. Around midnight ±UTC-offset the mosque fetch window and the device
fallback window disagree by a day (can drop today's remaining or first prayers).
Unify on one convention (device-local is the user-meaningful one).

---

## P2 — Type safety

### 9. Remove the 49 type-bypass casts in the mobile app
26 × `as never` (RPC args) + 23 × `as unknown as T` (results), all in `lib/feed.ts` and
friends. `packages/supabase/src/types.gen.ts` **already contains** the feed RPC
signatures — the casts are stale scaffolding. Where the generated `Json` types are too
loose (i18n text columns, attachments), add thin typed wrappers in `packages/supabase`
rather than casting at every call site. `zod` is already a dependency and completely
unused — either use it here for boundary parsing or drop it.

### 10. Type-generation drift guard
`types.ts` claims types.gen.ts "is gitignored once stable" — it's tracked (correctly).
Add a CI step: `pnpm db:types && git diff --exit-code packages/supabase/src/types.gen.ts`
so schema migrations can't land without regenerated types (which is what produced #9).

### 11. Split-brain TypeScript strictness
Root `tsconfig.base.json` enables `noUncheckedIndexedAccess` etc., but `apps/mobile`
extends `expo/tsconfig.base` and gets none of it (e.g. the unguarded `perSource[i]`
indexing in schedule-sync compiles only because of this). `packages/config/tsconfig/react-native.json`
exists but is unused by the app. Decide one regime; at minimum point the app at the shared RN config.

---

## P3 — Dead code & repo hygiene

- **Root `App.js` + `index.js`** — dead remnants (the app boots via `expo-router/entry` in
  `apps/mobile`; root has no expo dependency). Delete.
- **Expo template leftovers**: `constants/theme.ts` (template `#0a7ea4` palette, conflicts
  with `@tarjiha/ui` tokens — only `(tabs)/_layout.tsx` + `use-theme-color` still use it),
  `react-logo*.png`, `partial-react-logo.png`, `scripts/reset-project.js`. Migrate the tab
  bar to the unistyles theme and delete all of it.
- **Unused mobile deps**: `zod` (see #9), `react-hook-form`, `@hookform/resolvers`,
  `@types/geojson` — confirm with `knip`/`depcheck` and remove or adopt.
- **Workspace packages in `devDependencies`** (`@tarjiha/core`, `i18n`, `supabase`, `ui`)
  but imported at runtime — move to `dependencies`.
- **Docs drift**: README references `supabase/seed.sql` (doesn't exist); `types.ts` header
  comment (see #10); `prayer-scheduler` header claims service-role-only auth (false — see #5).
- **`apps/billing-web/.next` "file 2.json" Finder-duplicate clutter** on disk (untracked) — clean.
- **Edge-function import styles**: `prayer-scheduler` uses `deno.land/std serve` + `esm.sh`
  + `@ts-ignore`; newer functions use `jsr:`/`npm:` + `Deno.serve`. Standardize on the new
  style and add a `deno.json` so editors typecheck functions (today they're invisible to CI).

---

## P4 — Mobile app architecture (incremental)

### 12. Replace hand-rolled data fetching with TanStack Query
~10 hooks (`use-feed.ts`, `use-profile`, `use-my-mosques`, `entitlements`…) repeat the same
`useState/useEffect/useFocusEffect/cancelled` boilerplate, with three systematic defects:
- **Double fetch on mount** (`useEffect` + `useFocusEffect` both fire initially).
- **Silent failures** — every `catch { setPosts([]) }` renders an empty state instead of an
  error + retry; offline users can't tell "no data" from "failed".
- No caching/dedup between screens (the AsyncStorage caching in `lib/mosques.ts` /
  `lib/schedule.ts` is hand-rolled and can stay, but query caching subsumes most of it).

Migrate screen-by-screen; add one shared `<QueryErrorState onRetry>` component.

### 13. Decompose the giant screens
`adhkar/[category].tsx` (684), `mosque/[id]/iqamah.tsx` (485), `staff.tsx` (450),
`feed/ask.tsx` (323). Extract list items, modals, and the imperative logic into
components/hooks — prerequisite for testing them.

### 14. i18n completeness
The app ships en/ar/ur with RTL support, but: 8 hardcoded English `title:` strings in the
root `Stack` (`_layout.tsx:238-245`), `Alert.alert('Error', …)` in `sheikh/apply.tsx:156`,
and English Android channel names. Route titles should come from `t()` (set per-screen via
`Stack.Screen options` inside the screen, or a small map).

### 15. Backend logic duplication
`prayer-scheduler/index.ts` re-implements `pickRule`/`specificity`/`wallToUtc`/`tzOffsetMs`
from `packages/core/iqamah.ts`. They must produce identical results (client computes
sunrise + falls back locally; server fills the cache). Extract a `supabase/functions/_shared/`
module generated/copied from `packages/core` (or import core via npm specifier) so the two
can't drift. Until then, the core unit tests (#4) should encode the server's expected outputs.

### 16. Smaller items
- `subscribeToFeedPosts` listens to **all** `feed_posts` changes and refetches page 1 for
  every client — fine now, revisit with scale (filter to published, debounce).
- Two map stacks: `react-native-maps` + raster OSM tiles (native) vs MapLibre (web).
  OSM's tile usage policy requires attribution — verify it renders on native; consider
  `@maplibre/maplibre-react-native` to converge.
- 37 `console.*` calls — mostly `__DEV__`-gated; wrap in a tiny `log.ts` so production
  logging policy is one decision, not 37.
- `use-feed.ts` `hasMore = data.length >= 20` duplicates the default limit — share the constant.
- Document why `patches/@supabase__supabase-js` disables OTel (Hermes), so the patch
  isn't silently dropped on upgrade.

---

## Suggested sequencing

| Phase | Items | Effort |
|---|---|---|
| **0 — Stop the bleeding** | #1 lint fix, #2 pre-commit, #3 CI workflow, P3 deletions | ~1–2 days |
| **1 — Safety nets** | #4 vitest on `packages/core` + lib helpers, #10 types-drift CI | ~2–3 days |
| **2 — Type safety** | #9 remove casts + typed RPC wrappers, #11 tsconfig alignment | ~2–3 days |
| **3 — Hardening** | #5 function auth + queue claim, #6 checkout validation, #7 receipts, #8 date fix | ~3–4 days |
| **4 — Architecture** | #12 TanStack Query, #13 decomposition, #14 i18n, #15 shared core | incremental, ~2 weeks spread out |

Phases 0–2 are pure leverage: they make every subsequent change cheaper and safer and
should land before any new feature work.
