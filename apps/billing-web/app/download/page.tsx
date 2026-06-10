import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRightIcon, CheckIcon } from '@/components/icons';

export const metadata: Metadata = {
  title: 'Download the app',
  description:
    'Get the Tarjiha mosque app for iOS and Android — accurate prayer and iqamah times, adhan notifications, qibla compass, mosque events and Q&A with verified scholars.',
};

const highlights = [
  'Accurate prayer & iqamah times for your mosque',
  'Per-prayer adhan notifications, Jumu’ah aware',
  'Qibla compass and Hijri calendar',
  'Find and follow mosques near you',
  'Ask questions, answered by verified scholars',
  'English, Arabic and Urdu with full RTL support',
];

export default function DownloadPage() {
  return (
    <section className="mx-auto max-w-2xl px-6 py-20 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
        Get the app
      </p>
      <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
        Tarjiha for iOS and Android.
      </h1>
      <p className="mx-auto mt-4 max-w-xl text-neutral-600 dark:text-neutral-400">
        The mosque app for your daily prayers — and the dashboard your
        mosque&apos;s committee runs on. Free for every Muslim and every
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
    </section>
  );
}
