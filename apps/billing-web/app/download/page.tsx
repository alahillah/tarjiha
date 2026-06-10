import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRightIcon, CheckIcon } from '@/components/icons';
import { breadcrumbJsonLd, JsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Download the Masjid App for iOS & Android',
  description:
    'Get the Tarjiha mosque app for iOS and Android — accurate prayer and iqamah times, location-aware adhan notifications, qibla compass, adhkar library, mosque events and Q&A with verified scholars. Free for every Muslim.',
  alternates: { canonical: '/download' },
  openGraph: {
    title: 'Download Tarjiha — Mosque App for iOS & Android',
    description:
      'Prayer & iqamah times, smart adhan notifications, qibla, adhkar and scholar Q&A. Free for every Muslim and every masjid.',
  },
};

const highlights = [
  'Accurate prayer & iqamah times for your mosque — 13 calculation methods',
  'Location-aware adhan notifications, Jumuʿah aware on Fridays',
  'Qibla compass with distance to the Kaaba, plus Hijri dates',
  'Adhkar library: 96 duas with audio and progress tracking',
  'Find, join and add mosques near you — with verified badges',
  'Ask questions, answered by verified scholars in text or audio',
  'English, Arabic and Urdu with full RTL support',
  'Works offline — your timetable is cached on your device',
];

export default function DownloadPage() {
  return (
    <>
      <section className="mx-auto max-w-2xl px-6 py-20 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          Get the app
        </p>
        <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
          Tarjiha for iOS and Android.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-neutral-600 dark:text-neutral-400">
          The mosque app for your daily prayers — and the management toolkit
          your masjid&apos;s committee runs on. Free for every Muslim and every
          masjid.
        </p>

        <ul className="mx-auto mt-8 max-w-md space-y-3 text-left text-sm">
          {highlights.map((h) => (
            <li key={h} className="flex items-start gap-2">
              <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span className="text-neutral-700 dark:text-neutral-300">{h}</span>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <span className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-6 py-3 text-sm font-medium text-neutral-500 dark:border-white/10 dark:bg-neutral-900">
            App Store — coming soon
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-6 py-3 text-sm font-medium text-neutral-500 dark:border-white/10 dark:bg-neutral-900">
            Google Play — coming soon
          </span>
        </div>

        <p className="mt-6 text-sm text-neutral-500">
          Want early access for your masjid?{' '}
          <Link
            href="/#waitlist"
            className="inline-flex items-center gap-1 font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            Join the waitlist
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </p>

        <p className="mt-10 text-sm text-neutral-500">
          Curious what&apos;s inside? Browse{' '}
          <Link
            href="/features"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            every feature in detail
          </Link>{' '}
          or see{' '}
          <Link
            href="/pricing"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            plans for your masjid
          </Link>
          .
        </p>
      </section>

      <JsonLd data={breadcrumbJsonLd([{ name: 'Download', path: '/download' }])} />
    </>
  );
}
