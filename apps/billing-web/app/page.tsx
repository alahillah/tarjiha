import Link from "next/link";
import { ProductPreview } from "@/components/product-preview";
import {
  ArrowRightIcon,
  BadgeCheckIcon,
  BellIcon,
  BookIcon,
  CalendarIcon,
  ChartIcon,
  CheckIcon,
  CompassIcon,
  GlobeIcon,
  HeartIcon,
  MapPinIcon,
  MegaphoneIcon,
  MicIcon,
  MosqueIcon,
  PaletteIcon,
  ShieldIcon,
  SparklesIcon,
  UsersIcon,
} from "@/components/icons";
import { faqJsonLd, JsonLd } from "@/lib/seo";

const stats = [
  { value: "13", label: "prayer calculation methods" },
  { value: "10 km", label: "smart notification radius" },
  { value: "3", label: "languages with full RTL" },
  { value: "96", label: "adhkar with audio & progress" },
];

const steps = [
  {
    n: "01",
    title: "Download & join your masjid",
    body: "Get Tarjiha on iOS or Android, find mosques near you with live distance, and join the ones you pray at. If your masjid isn't listed yet, add it from the app in minutes.",
  },
  {
    n: "02",
    title: "Claim it for your committee",
    body: "Verify ownership with an on-site code, phone or documents. Verified mosques get a badge and full control of their timetable, with committee roles for the whole team.",
  },
  {
    n: "03",
    title: "Publish once, reach everyone",
    body: "Set calculation method and iqamah rules once — every member's app and notifications follow automatically. Announce events and news without another WhatsApp group.",
  },
];

const features = [
  {
    icon: MosqueIcon,
    title: "Accurate prayer & iqamah times",
    body: "Computed with 13 industry-standard methods — ISNA, MWL, Umm al-Qura, Karachi, Egyptian, Dubai, Turkey and more — plus Hanafi or Standard Asr, per-prayer iqamah rules and special-day overrides.",
  },
  {
    icon: BellIcon,
    title: "Location-aware adhan notifications",
    body: "Per-prayer adhan, iqamah and sunrise reminders that follow your mosque's real timetable, switch to Jumuʿah on Fridays, and pause automatically when you travel beyond 10 km — even with the app closed.",
  },
  {
    icon: MicIcon,
    title: "Q&A with verified scholars",
    body: "Ask questions privately or publicly. Verified sheikhs answer in text or recorded audio with automatic transcripts, organised by topic and searchable by the whole community.",
  },
  {
    icon: CalendarIcon,
    title: "Events & announcements",
    body: "Publish khutbahs, classes and Eid programmes with RSVPs and capacity. Send announcements in English, Arabic and Urdu — scheduled, pinned, targeted, with optional push.",
  },
  {
    icon: UsersIcon,
    title: "Committee roles & permissions",
    body: "Owner, admin, moderator, muezzin and content editor roles with in-app invitations. The muezzin edits timings, editors publish content — nobody shares one login.",
  },
  {
    icon: ChartIcon,
    title: "Member insights",
    body: "See members joined over time, push delivery rates, upcoming events and active announcements — engagement your committee can actually act on.",
  },
  {
    icon: CompassIcon,
    title: "Qibla, Hijri & adhkar",
    body: "A tilt-compensated qibla compass with distance to the Kaaba, Hijri dates everywhere, a 96-dua adhkar library with audio and progress, and a full surah index.",
  },
  {
    icon: BadgeCheckIcon,
    title: "Verified mosques",
    body: "Committees claim their mosque with an on-site code, phone or documents. Verified masjids carry a badge the whole community can trust.",
  },
  {
    icon: PaletteIcon,
    title: "Your masjid's identity",
    body: "Pro masjids add their own logo, banner and accent colour, so the app feels like home for their community.",
  },
];

const calcMethods = [
  "Muslim World League",
  "ISNA / North America",
  "Umm al-Qura",
  "Egyptian",
  "Karachi",
  "Dubai",
  "Qatar",
  "Kuwait",
  "Singapore",
  "Turkey",
  "Tehran",
  "Moonsighting Committee",
  "Custom",
];

const faqs = [
  {
    q: "What is Tarjiha?",
    a: "Tarjiha is a mosque management system and community app in one: worshippers get accurate prayer times, location-aware adhan notifications, a qibla compass, adhkar and scholar-answered Q&A, while mosque committees manage iqamah timetables, special-day overrides, events, announcements, team roles, branding and engagement insights from the same app.",
  },
  {
    q: "Is Tarjiha free for masjids?",
    a: "Yes. The Community plan — prayer and iqamah timings, notifications, qibla, Hijri dates, adhkar and the scholar Q&A feed — is free forever for every Muslim and every mosque. Masjid Pro ($19/month or $190/year per mosque) unlocks committee roles, special-day overrides, events with RSVPs, push announcements, member insights and custom branding.",
  },
  {
    q: "Where do prayer times come from?",
    a: "Times are calculated with 13 industry-standard methods — including ISNA, Muslim World League, Umm al-Qura, Egyptian, Karachi, Dubai, Qatar, Kuwait, Singapore, Turkey, Tehran and Moonsighting Committee — with Standard or Hanafi Asr, configured per masjid. Committees then layer iqamah rules and per-day overrides on top, so the app always shows what your mosque actually follows.",
  },
  {
    q: "How do the prayer notifications work?",
    a: "Each member chooses which prayers to be reminded about. Notifications follow the mosque's real timetable — adhan, iqamah and sunrise — switch to Jumuʿah automatically on Fridays, and are location-aware: they pause when you're more than 10 km from your mosque and resume when you return, even if the app is closed. When you travel, Tarjiha can fall back to times calculated for wherever you are.",
  },
  {
    q: "Who can manage our masjid in the app?",
    a: "The mosque owner invites committee members with scoped roles — admin, moderator, muezzin or content editor. Each role has exactly the permissions it needs: the muezzin updates timings, content editors publish events and announcements, moderators handle members. Invitations are accepted in-app, so nobody shares a password.",
  },
  {
    q: "How do mosques get verified?",
    a: "A committee claims their mosque inside the app and proves ownership with an on-site code, a phone verification or documents. Once reviewed, the mosque shows a verified badge and the committee controls its timetable, events and announcements.",
  },
  {
    q: "Which languages does Tarjiha support?",
    a: "The app is fully localised in English, Arabic and Urdu with complete right-to-left support. Announcements and event details can be written in all three languages, and each member sees their own language automatically.",
  },
  {
    q: "Does Tarjiha work offline or while travelling?",
    a: "Yes. Your mosque's schedule is cached on the device, so timetables and notifications keep working without a connection. When you're far from your saved mosques, prayer reminders can follow your current location instead.",
  },
  {
    q: "What about privacy and payments?",
    a: "We never sell community data, and notifications are sent on your mosque's behalf only. Subscriptions are processed by Paddle, our merchant of record — card numbers never touch our servers.",
  },
];

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,theme(colors.brand.100/.6),transparent_70%)] dark:bg-[radial-gradient(60%_50%_at_50%_0%,theme(colors.brand.900/.5),transparent_70%)]"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-brand/30 to-transparent"
        />
        <div className="mx-auto max-w-6xl px-5 pt-16 pb-14 text-center sm:px-6 sm:pt-24 sm:pb-16">
          <div className="animate-rise">
            <Link
              href="/pricing"
              className="group inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white/80 px-3 py-1 text-xs font-medium text-neutral-700 shadow-sm backdrop-blur transition-colors hover:bg-white dark:border-white/10 dark:bg-neutral-900/60 dark:text-neutral-300"
            >
              <span className="inline-flex h-1.5 w-1.5 rounded-full bg-brand" />
              Private beta is open — see plans
              <ArrowRightIcon className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5" />
            </Link>

            <h1 className="mx-auto mt-7 max-w-4xl text-balance text-[2.1rem] font-semibold leading-[1.08] tracking-tight text-neutral-950 sm:mt-8 sm:text-5xl md:text-6xl lg:text-7xl dark:text-white">
              The mosque management system your whole community will love.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-relaxed text-neutral-600 sm:mt-6 sm:text-lg dark:text-neutral-300">
              Tarjiha is the masjid app that does both: accurate prayer &amp;
              iqamah times, location-aware adhan notifications, qibla, adhkar
              and scholar-answered Q&amp;A for worshippers — plus events,
              announcements, committee roles, insights and branding for the
              team that runs the mosque.
            </p>

            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:mt-10 sm:flex-row sm:items-center">
              <Link href="/download" className="tj-btn-primary">
                Get the free app
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link href="#waitlist" className="tj-btn-secondary">
                Bring it to your masjid
              </Link>
            </div>
          </div>

          <ProductPreview />
        </div>
      </section>

      {/* Stats */}
      <section className="border-y border-neutral-200/80 bg-white/60 dark:border-white/10 dark:bg-neutral-950/40">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-y-8 px-5 py-10 sm:px-6 md:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="px-2 text-center">
              <p className="text-3xl font-semibold tracking-tight text-brand sm:text-4xl">
                {s.value}
              </p>
              <p className="mt-1 text-xs uppercase tracking-wider text-neutral-500">
                {s.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="tj-eyebrow">How it works</p>
          <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl dark:text-white">
            From download to a connected masjid in three steps.
          </h2>
        </div>
        <div className="mt-12 grid gap-4 sm:mt-14 sm:gap-6 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="tj-card relative p-6 sm:p-7">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-sm font-semibold text-brand ring-1 ring-brand-100 dark:bg-brand-900/40 dark:text-brand-300 dark:ring-brand-800/50">
                {s.n}
              </span>
              <h3 className="mt-4 text-base font-semibold text-neutral-950 dark:text-white">
                {s.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                {s.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Features grid */}
      <section id="features" className="mx-auto max-w-6xl px-5 pb-16 sm:px-6 sm:pb-24">
        <div className="mx-auto max-w-2xl">
          <p className="tj-eyebrow">Features</p>
          <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl dark:text-white">
            Everything a masjid needs. Nothing it doesn&apos;t.
          </h2>
          <p className="mt-4 text-neutral-600 dark:text-neutral-400">
            Tarjiha replaces the patchwork of WhatsApp groups, printed
            timetables and separate event tools with one calm, focused mosque
            app for worshippers and committees alike.{" "}
            <Link
              href="/features"
              className="font-medium text-brand underline-offset-2 hover:underline"
            >
              See every feature in detail →
            </Link>
          </p>
        </div>

        <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-200/70 sm:mt-14 sm:grid-cols-2 lg:grid-cols-3 dark:border-white/10 dark:bg-white/10">
          {features.map((f) => (
            <div
              key={f.title}
              className="flex flex-col gap-3 bg-white p-6 transition-colors hover:bg-neutral-50 sm:p-7 dark:bg-neutral-900 dark:hover:bg-neutral-800"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand ring-1 ring-brand-100 dark:bg-brand-900/40 dark:text-brand-300 dark:ring-brand-800/50">
                <f.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-1 text-base font-semibold text-neutral-950 dark:text-white">
                {f.title}
              </h3>
              <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                {f.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Prayer engine deep dive */}
      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-6 sm:py-16">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-12">
          <div>
            <p className="tj-eyebrow">Prayer times engine</p>
            <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl dark:text-white">
              Prayer times your mosque actually follows.
            </h2>
            <p className="mt-4 text-neutral-600 dark:text-neutral-400">
              Generic prayer apps guess. Tarjiha lets each masjid pick its
              calculation method and Asr school, then layer real iqamah rules
              on top — fixed times or offsets, per prayer, per weekday, with
              seasonal validity. Ramadan and Eid? One-day overrides, with a
              note for the community.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "Fixed or offset iqamah per prayer — including Jumuʿah",
                "Weekday-specific rules and seasonal date ranges",
                "Special-day adhan & iqamah overrides with notes",
                "Mosque-local dates and Hijri calendar throughout",
                "Schedules cached offline on every member's device",
              ].map((b) => (
                <li key={b} className="flex items-start gap-2.5">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  <span className="text-neutral-700 dark:text-neutral-300">
                    {b}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative">
            <div
              aria-hidden
              className="absolute -inset-6 -z-10 rounded-3xl bg-gradient-to-br from-brand-100 to-transparent blur-2xl dark:from-brand-900/40"
            />
            <div className="tj-card p-6 shadow-xl">
              <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-50">
                13 calculation methods, configured per masjid
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {calcMethods.map((m) => (
                  <span
                    key={m}
                    className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs text-neutral-700 dark:border-white/10 dark:bg-neutral-950/60 dark:text-neutral-300"
                  >
                    {m}
                  </span>
                ))}
              </div>
              <div className="mt-5 rounded-xl bg-gold-50 p-4 text-xs text-neutral-600 ring-1 ring-gold-100 dark:bg-gold-700/15 dark:text-neutral-400 dark:ring-gold-700/30">
                <p className="font-medium text-neutral-800 dark:text-neutral-200">
                  Asr school
                </p>
                <p className="mt-1">
                  Standard (Shafiʿi, Maliki, Hanbali) or Hanafi — your mosque
                  chooses, every member&apos;s app follows.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Notifications deep dive */}
      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-6 sm:py-16">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-12">
          <div className="order-2 md:order-1">
            <div className="tj-card p-5 shadow-xl">
              {[
                {
                  title: "Maghrib in 10 minutes",
                  body: "Adhan 6:48 PM · Iqamah 6:53 PM",
                  time: "now",
                },
                {
                  title: "Jumuʿah at Masjid An-Noor",
                  body: "Khutbah 1:30 PM — replaces Dhuhr today",
                  time: "Fri",
                },
                {
                  title: "You're travelling",
                  body: "Reminders now follow your current location",
                  time: "2d",
                },
              ].map((n) => (
                <div
                  key={n.title}
                  className="flex items-start gap-3 border-b border-neutral-100 py-3 last:border-b-0 dark:border-white/10"
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand dark:bg-brand-900/40 dark:text-brand-300">
                    <BellIcon className="h-4 w-4" />
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-neutral-900 dark:text-neutral-50">
                      {n.title}
                    </p>
                    <p className="text-xs text-neutral-500">{n.body}</p>
                  </div>
                  <span className="text-xs text-neutral-400">{n.time}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="order-1 md:order-2">
            <p className="tj-eyebrow">Notifications</p>
            <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl dark:text-white">
              Reminders that know where you are.
            </h2>
            <p className="mt-4 text-neutral-600 dark:text-neutral-400">
              Adhan, iqamah and sunrise reminders per prayer, exactly on your
              mosque&apos;s timetable. Cross the 10 km boundary and they pause;
              come back and they resume — handled by the OS in the background,
              even when the app is closed.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "Per-prayer preferences for every member",
                "Jumuʿah-aware Fridays, automatically",
                "Pauses beyond 10 km, resumes on return — battery friendly",
                "Falls back to your device's location when travelling",
                "Works offline thanks to on-device schedule cache",
              ].map((b) => (
                <li key={b} className="flex items-start gap-2.5">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  <span className="text-neutral-700 dark:text-neutral-300">
                    {b}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Q&A deep dive */}
      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-6 sm:py-16">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-12">
          <div>
            <p className="tj-eyebrow">Scholar Q&amp;A</p>
            <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl dark:text-white">
              Real questions, answered by verified scholars.
            </h2>
            <p className="mt-4 text-neutral-600 dark:text-neutral-400">
              Members ask in the app; verified sheikhs answer in text or
              recorded audio — with automatic transcripts so every answer is
              readable and searchable. Sensitive questions can stay private
              between you and the scholar.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "Scholars verified with credentials before they can answer",
                "Audio answers with automatic transcripts",
                "Topic categories, search, and a personal questions list",
                "Private answers or published for the whole community",
              ].map((b) => (
                <li key={b} className="flex items-start gap-2.5">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  <span className="text-neutral-700 dark:text-neutral-300">
                    {b}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative">
            <div
              aria-hidden
              className="absolute -inset-6 -z-10 rounded-3xl bg-gradient-to-br from-brand-100 to-transparent blur-2xl dark:from-brand-900/40"
            />
            <div className="tj-card p-5 shadow-xl">
              <div className="rounded-xl border border-neutral-200 p-4 dark:border-white/10">
                <p className="text-xs uppercase tracking-wider text-neutral-500">
                  Question · Fiqh of travel
                </p>
                <p className="mt-2 text-sm font-medium text-neutral-900 dark:text-neutral-50">
                  How should I combine prayers on a long journey?
                </p>
              </div>
              <div className="mt-3 rounded-xl bg-brand-50/70 p-4 ring-1 ring-brand-100 dark:bg-brand-900/30 dark:ring-brand-800/50">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand text-[10px] font-semibold text-white">
                    SI
                  </span>
                  <div>
                    <p className="flex items-center gap-1 text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      Shaykh Ibrahim
                      <BadgeCheckIcon className="h-3.5 w-3.5 text-brand" />
                    </p>
                    <p className="text-[10px] text-neutral-500">
                      Verified scholar · Fiqh
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-white/80 px-3 py-2 dark:bg-neutral-900/60">
                  <MicIcon className="h-4 w-4 text-brand" />
                  <span className="h-1 flex-1 rounded-full bg-brand-200 dark:bg-brand-900">
                    <span className="block h-1 w-2/3 rounded-full bg-brand" />
                  </span>
                  <span className="text-[10px] text-neutral-500">2:41</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  Transcript: “When the journey exceeds the distance of qasr,
                  you may shorten and combine…”
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Committee suite */}
      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-6 sm:py-16">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-12">
          <div className="order-2 md:order-1">
            <div className="tj-card p-5 shadow-xl">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Committee</p>
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand dark:bg-brand-900/40 dark:text-brand-300">
                  5 roles
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {[
                  { name: "Imam Yusuf", role: "Owner", color: "#0f7d5e" },
                  {
                    name: "Br. Ahmed",
                    role: "Muezzin — edits timings",
                    color: "#2c6fb5",
                  },
                  {
                    name: "Br. Bilal",
                    role: "Moderator — members & flags",
                    color: "#b5455f",
                  },
                  {
                    name: "Sr. Aisha",
                    role: "Content editor — events & news",
                    color: "#c9a227",
                  },
                ].map((m) => (
                  <div
                    key={m.name}
                    className="flex items-center justify-between rounded-xl border border-neutral-200 px-3 py-2 dark:border-white/10"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white"
                        style={{ background: m.color }}
                      >
                        {m.name
                          .split(" ")
                          .map((p) => p[0])
                          .join("")}
                      </span>
                      <div>
                        <p className="text-sm font-medium">{m.name}</p>
                        <p className="text-xs text-neutral-500">{m.role}</p>
                      </div>
                    </div>
                    <span className="text-xs text-brand">Active</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="order-1 md:order-2">
            <p className="tj-eyebrow">For committees</p>
            <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl dark:text-white">
              Run the masjid as a team — not as one tired admin.
            </h2>
            <p className="mt-4 text-neutral-600 dark:text-neutral-400">
              Masjid Pro gives your committee scoped roles, multilingual
              announcements with push, events with RSVPs and capacity,
              special-day overrides, custom branding and real engagement
              insights — all managed from the same app your community already
              uses.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "Owner, admin, moderator, muezzin & content editor roles",
                "In-app invitations members accept or decline",
                "Announcements targeted to everyone, admins or a single role",
                "Insights: member growth, push delivery, content activity",
              ].map((b) => (
                <li key={b} className="flex items-start gap-2.5">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  <span className="text-neutral-700 dark:text-neutral-300">
                    {b}
                  </span>
                </li>
              ))}
            </ul>
            <Link
              href="/pricing"
              className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-brand underline-offset-2 hover:underline"
            >
              See Masjid Pro pricing
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-6 sm:py-16">
        <div className="grid gap-8 rounded-3xl border border-neutral-200 bg-white p-8 shadow-sm shadow-neutral-900/[0.04] md:grid-cols-3 md:p-12 dark:border-white/10 dark:bg-neutral-900 dark:shadow-none">
          {[
            {
              icon: ShieldIcon,
              title: "Privacy first",
              body: "We never sell community data. Your members belong to your masjid.",
            },
            {
              icon: SparklesIcon,
              title: "Built for amanah",
              body: "Designed with imams and trustees to respect Islamic values at every step.",
            },
            {
              icon: GlobeIcon,
              title: "Made for everyone",
              body: "English, Arabic and Urdu with full RTL, light & dark themes — for small jamaʿats and large markaz alike.",
            },
          ].map((b) => (
            <div key={b.title}>
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gold-50 text-gold-700 ring-1 ring-gold-100 dark:bg-gold-700/15 dark:text-gold-300 dark:ring-gold-700/30">
                <b.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-semibold">{b.title}</h3>
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                {b.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* More in the app strip */}
      <section className="mx-auto max-w-6xl px-5 pb-8 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: MapPinIcon,
              title: "Find mosques nearby",
              body: "Live distance, verified badges and one-tap directions.",
            },
            {
              icon: HeartIcon,
              title: "Adhkar that travel with you",
              body: "96 duas in 13 categories — morning, evening, travel and more — with audio and progress.",
            },
            {
              icon: BookIcon,
              title: "Surah index",
              body: "All 114 surahs at your fingertips, a tap away from reading.",
            },
            {
              icon: MegaphoneIcon,
              title: "Add your masjid",
              body: "Not listed yet? Add it with photos in minutes, right from the app.",
            },
          ].map((c) => (
            <div key={c.title} className="tj-card p-6">
              <c.icon className="h-5 w-5 text-brand" />
              <h3 className="mt-3 text-sm font-semibold text-neutral-950 dark:text-white">
                {c.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                {c.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA / waitlist */}
      <section id="waitlist" className="mx-auto max-w-5xl px-5 py-16 sm:px-6 sm:py-20">
        <div className="relative overflow-hidden rounded-3xl bg-brand-900 px-6 py-12 text-center sm:px-12 sm:py-14">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_50%_0%,theme(colors.brand.500/.35),transparent_70%)]"
          />
          <div
            aria-hidden
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-400/50 to-transparent"
          />
          <h2 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Bring Tarjiha to your masjid.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-brand-100">
            Join the private beta. We&apos;ll guide your committee through setup
            and migrate your timings for you.
          </p>
          <form
            action="https://formspree.io/f/xojbqlpz"
            method="POST"
            className="mx-auto mt-8 flex max-w-md flex-col gap-2 sm:flex-row"
          >
            <input
              type="email"
              name="email"
              required
              placeholder="you@masjid.org"
              aria-label="Email address"
              className="w-full rounded-xl bg-white/10 px-5 py-3 text-sm text-white placeholder:text-brand-100/70 ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-gold-400"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-brand-900 transition-colors hover:bg-gold-50"
            >
              Request access
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </form>
          <p className="mt-3 text-xs text-brand-100/70">
            No spam. We&apos;ll only email you about your beta invite.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-5 py-16 sm:px-6 sm:py-20">
        <p className="tj-eyebrow justify-center">FAQ</p>
        <h2 className="mt-3 text-center text-balance text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl dark:text-white">
          Questions, answered.
        </h2>
        <div className="mt-10 divide-y divide-neutral-200 dark:divide-white/10">
          {faqs.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer items-center justify-between gap-4 text-base font-medium text-neutral-900 dark:text-neutral-50">
                {f.q}
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 transition-transform group-open:rotate-45 dark:border-white/10">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                {f.a}
              </p>
            </details>
          ))}
        </div>
        <p className="mt-8 text-center text-sm text-neutral-500">
          New to this kind of software? Read our guide:{" "}
          <Link
            href="/mosque-management-system"
            className="font-medium text-brand underline-offset-2 hover:underline"
          >
            What is a mosque management system?
          </Link>
        </p>
      </section>

      <JsonLd data={faqJsonLd(faqs)} />
    </>
  );
}
