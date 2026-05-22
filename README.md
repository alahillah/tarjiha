# Tarjiha — Mosque Management System

> A worldwide, multilingual platform connecting Muslims to their local mosques.
> Built with Expo (iOS / Android / Web) and Supabase.

## Vision

Free users discover and join nearby mosques to receive accurate **Adhan & Iqamah**
notifications, events, and announcements. Verified mosques can upgrade to **Pro** for
full role-based management, or **Custom** for bespoke features.

## Tech Stack

- **Apps**: Expo (React Native) for iOS, Android, Web; Next.js for the billing site
- **Backend**: Supabase (Postgres + PostGIS, Auth, Storage, Realtime, Edge Functions)
- **Auth**: Email OTP (Resend SMTP) + Google + Apple sign-in
- **Prayer math**: [`adhan-js`](https://github.com/batoulapps/adhan-js)
- **Notifications**: Expo Push (FCM / APNs) + locally scheduled notifications
- **Maps**: MapLibre + OSM tiles
- **Billing**: Stripe (on the separate billing website) → Supabase webhook
- **i18n**: English, Arabic, Urdu — RTL-first

## Repository Layout

```
tarjiha/
├── apps/
│   ├── mobile/              # Expo app (iOS, Android, Web)
│   └── billing-web/         # Next.js marketing + Stripe checkout
├── packages/
│   ├── ui/                  # Shared RTL-aware components
│   ├── core/                # Domain logic (prayer calc, formatting)
│   ├── supabase/            # Generated types + client wrappers
│   ├── i18n/                # Locale bundles (en, ar, ur)
│   └── config/              # Shared eslint/tsconfig/prettier configs
├── supabase/
│   ├── migrations/
│   ├── functions/           # Edge Functions (Deno)
│   └── seed.sql
└── docs/
```

## Prerequisites

- Node.js ≥ 20 (use `.nvmrc`)
- pnpm ≥ 9 (`corepack enable && corepack prepare pnpm@9.1.0 --activate`)
- Supabase CLI (for local backend dev)
- Expo CLI (`npx expo`)

## Getting Started

```bash
pnpm install
pnpm dev          # run all apps in dev mode
pnpm lint         # lint everything
pnpm typecheck    # type-check everything
pnpm test         # run all tests
pnpm format       # format with Prettier
```

## Status

🚧 **Phase 0 — Foundations.** See the session plan for the full phased roadmap.

## License

Proprietary — All rights reserved.
