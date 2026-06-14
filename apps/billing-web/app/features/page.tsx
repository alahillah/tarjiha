import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRightIcon,
  BadgeCheckIcon,
  BellIcon,
  BookIcon,
  CalendarIcon,
  ChartIcon,
  CheckIcon,
  ClockIcon,
  CompassIcon,
  HeartIcon,
  LanguagesIcon,
  MapPinIcon,
  MegaphoneIcon,
  MicIcon,
  MoonIcon,
  MosqueIcon,
  PaletteIcon,
  SmartphoneIcon,
  UsersIcon,
} from "@/components/icons";
import { breadcrumbJsonLd, JsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Features — Everything in the Tarjiha Masjid App",
  description:
    "Every Tarjiha feature in detail: prayer & iqamah times with 13 calculation methods, location-aware adhan notifications, qibla compass, adhkar library, scholar Q&A — plus committee roles, events with RSVPs, multilingual announcements, member insights and custom branding.",
  alternates: { canonical: "/features" },
  openGraph: {
    title: "Tarjiha Features — Mosque Management & Masjid App",
    description:
      "Prayer times engine, smart notifications, scholar Q&A, committee tools, insights and more — every feature of the Tarjiha mosque app, explained.",
  },
};

type Feature = {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  title: string;
  body: string;
  points: string[];
  pro?: boolean;
};

const worshipperFeatures: Feature[] = [
  {
    icon: ClockIcon,
    title: "Prayer & iqamah timetable",
    body: "Each mosque's timetable is computed server-side with the adhan algorithm suite and the settings its own committee chooses — then cached on your device so it works offline.",
    points: [
      "13 calculation methods: Muslim World League, ISNA / North America, Umm al-Qura, Egyptian, Karachi, Dubai, Qatar, Kuwait, Singapore, Turkey, Tehran, Moonsighting Committee and custom",
      "Standard or Hanafi Asr, per mosque",
      "Real iqamah times set by the committee — not estimates",
      "Mosque-local dates with the Hijri calendar throughout",
      "Full offline support via on-device schedule cache",
    ],
  },
  {
    icon: BellIcon,
    title: "Location-aware adhan notifications",
    body: "Reminders for adhan, iqamah and sunrise that follow your mosque's actual timetable — and know when you've travelled away.",
    points: [
      "Per-prayer preferences: choose exactly which reminders you want",
      "Jumuʿah replaces Dhuhr automatically on Fridays",
      "Pauses beyond 10 km from your mosque, resumes when you return — using OS-level geofencing that works even with the app closed",
      "Falls back to times for your current location while travelling",
      "Scheduled locally on your device, so they fire without internet",
    ],
  },
  {
    icon: MapPinIcon,
    title: "Mosque discovery",
    body: "Find mosques around you, see who runs them, and get there.",
    points: [
      "Nearby mosques sorted by live distance",
      "Verified badges for committee-claimed mosques",
      "One-tap directions in your maps app",
      "Add a missing mosque with details and photos, right from the app",
    ],
  },
  {
    icon: MicIcon,
    title: "Q&A with verified scholars",
    body: "Ask real questions and get answers from sheikhs who have been verified with credentials — not anonymous internet advice.",
    points: [
      "Scholars apply with evidence and are reviewed before answering",
      "Text or recorded audio answers with automatic transcripts",
      "Topic categories and full-text search",
      "Keep answers private or publish them for the community",
      "Track all your questions in one place",
    ],
  },
  {
    icon: CompassIcon,
    title: "Qibla compass",
    body: "A tilt-compensated compass pointing to the Kaaba from anywhere on Earth.",
    points: [
      "True-north heading fused from your device's sensors",
      "Live distance to the Kaaba",
      "Works alongside the Hijri date display",
    ],
  },
  {
    icon: HeartIcon,
    title: "Adhkar library",
    body: "96 authentic supplications organised the way you live your day.",
    points: [
      "13 categories: morning, evening, after salah, sleep, waking, wudu, mosque, food, travel, distress, forgiveness and more",
      "Audio recitation and per-dhikr progress tracking",
      "Beautiful Arabic typography with translations",
    ],
  },
  {
    icon: BookIcon,
    title: "Surah index",
    body: "All 114 surahs with Arabic names, transliterations and translations — one tap from reading.",
    points: [
      "Search by name, translation or number",
      "Opens your surah on quran.com instantly",
    ],
  },
  {
    icon: LanguagesIcon,
    title: "Three languages, full RTL",
    body: "Tarjiha is completely localised — not just translated menus.",
    points: [
      "English, Arabic and Urdu across the entire app",
      "Full right-to-left layouts for Arabic and Urdu",
      "Light and dark themes",
      "Announcements and events display in your language when the committee provides it",
    ],
  },
];

const committeeFeatures: Feature[] = [
  {
    icon: BadgeCheckIcon,
    title: "Mosque claiming & verification",
    body: "Take ownership of your mosque's presence with a verification process the community can trust.",
    points: [
      "Verify with an on-site code, phone call or documents",
      "Verified badge shown to every member",
      "Full control of timetable, events and announcements after approval",
    ],
  },
  {
    icon: UsersIcon,
    title: "Committee roles & invitations",
    body: "Five scoped roles so every volunteer has exactly the access they need — and no more.",
    points: [
      "Owner, admin, moderator, muezzin and content editor",
      "Muezzin edits timings; content editors publish events and news; moderators handle members",
      "In-app invitations that members accept or decline",
      "No shared passwords, ever",
    ],
    pro: true,
  },
  {
    icon: MoonIcon,
    title: "Iqamah rules & special-day overrides",
    body: "Express your mosque's real schedule, however it works.",
    points: [
      "Fixed iqamah times or offsets from adhan, per prayer — including Jumuʿah",
      "Different rules for weekdays, weekends or specific days",
      "Seasonal validity windows for winter and summer timetables",
      "One-day overrides for Ramadan, Eid and special occasions, with notes (Pro)",
    ],
    pro: true,
  },
  {
    icon: CalendarIcon,
    title: "Events with RSVPs",
    body: "Khutbahs, classes, iftars and Eid programmes — published where your community already looks.",
    points: [
      "Titles and descriptions in English, Arabic and Urdu",
      "RSVPs — going, maybe, declined — with optional capacity",
      "Cover images, locations and start/end times",
      "Members see upcoming events right on the mosque profile",
    ],
    pro: true,
  },
  {
    icon: MegaphoneIcon,
    title: "Announcements with push",
    body: "Reach everyone without herding them into another group chat.",
    points: [
      "Write once in up to three languages — members read in theirs",
      "Schedule publishing and expiry; pin the important ones",
      "Target everyone, admins only, a specific role or one member",
      "Optional push notification with every announcement",
    ],
    pro: true,
  },
  {
    icon: ChartIcon,
    title: "Member insights",
    body: "Know whether your community is actually growing and seeing what you publish.",
    points: [
      "Total and new members, with a joins-over-time view up to 365 days",
      "Push delivery statistics, including the last 24 hours",
      "Upcoming events and active announcements at a glance",
      "Pending committee invitations tracked automatically",
    ],
    pro: true,
  },
  {
    icon: PaletteIcon,
    title: "Custom branding",
    body: "Make the app feel like your masjid.",
    points: [
      "Upload your logo and banner",
      "Set an accent colour for your mosque's profile",
    ],
    pro: true,
  },
];

function FeatureCard({ f }: { f: Feature }) {
  return (
    <div className="rounded-2xl border border-neutral-200/70 bg-white p-7 dark:border-white/10 dark:bg-neutral-950">
      <div className="flex items-center justify-between">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand ring-1 ring-brand-100 dark:bg-brand-900/40 dark:text-brand-300 dark:ring-brand-800/50">
          <f.icon className="h-5 w-5" />
        </span>
        {f.pro && (
          <span className="rounded-full bg-gold-500 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-900">
            Masjid Pro
          </span>
        )}
      </div>
      <h3 className="mt-4 text-lg font-semibold text-neutral-950 dark:text-white">
        {f.title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
        {f.body}
      </p>
      <ul className="mt-4 space-y-2.5 text-sm">
        {f.points.map((p) => (
          <li key={p} className="flex items-start gap-2">
            <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span className="text-neutral-700 dark:text-neutral-300">{p}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function FeaturesPage() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-6 pt-20 pb-12 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-700 dark:text-gold-400">
          Features
        </p>
        <h1 className="mx-auto mt-3 max-w-3xl text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
          Every feature of the Tarjiha masjid app, explained.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-neutral-600 dark:text-neutral-300">
          One app, two audiences: worshippers who want accurate prayer times
          and a connected community, and committees who need real mosque
          management software. Here&apos;s everything Tarjiha does today.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-sm">
          <a
            href="#worshippers"
            className="rounded-full border border-neutral-200 bg-white px-4 py-2 font-medium text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-white/10 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            For worshippers
          </a>
          <a
            href="#committees"
            className="rounded-full border border-neutral-200 bg-white px-4 py-2 font-medium text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-white/10 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            For mosque committees
          </a>
        </div>
      </section>

      <section id="worshippers" className="mx-auto max-w-6xl px-6 py-12">
        <div className="flex items-center gap-3">
          <SmartphoneIcon className="h-5 w-5 text-emerald-600" />
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            For worshippers — free, forever
          </h2>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-neutral-600 dark:text-neutral-400">
          Everything below is part of the free Community plan, for every Muslim
          and every mosque.
        </p>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {worshipperFeatures.map((f) => (
            <FeatureCard key={f.title} f={f} />
          ))}
        </div>
      </section>

      <section id="committees" className="mx-auto max-w-6xl px-6 py-12">
        <div className="flex items-center gap-3">
          <MosqueIcon className="h-5 w-5 text-emerald-600" />
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            For mosque committees
          </h2>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-neutral-600 dark:text-neutral-400">
          Claiming and verification are free. Features marked Masjid Pro are
          part of the per-mosque subscription —{" "}
          <Link
            href="/pricing"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            see pricing
          </Link>
          .
        </p>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {committeeFeatures.map((f) => (
            <FeatureCard key={f.title} f={f} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-16 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-brand-900 px-6 py-12 text-center sm:px-12">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_50%_0%,theme(colors.brand.500/.35),transparent_70%)]"
          />
          <div
            aria-hidden
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-400/50 to-transparent"
          />
          <h2 className="text-balance text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            See it all in action.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-brand-100">
            Download Tarjiha free for iOS and Android, or bring your committee
            on board with Masjid Pro.
          </p>
          <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Link
              href="/download"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-brand-900 transition-colors hover:bg-gold-50"
            >
              Get the free app
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center justify-center rounded-xl border border-white/20 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              Compare plans
            </Link>
          </div>
        </div>
      </section>

      <JsonLd data={breadcrumbJsonLd([{ name: "Features", path: "/features" }])} />
    </>
  );
}
