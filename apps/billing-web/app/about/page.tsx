import type { Metadata } from 'next';
import Link from 'next/link';
import { GlobeIcon, ShieldIcon, SparklesIcon } from '@/components/icons';
import { breadcrumbJsonLd, JsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'About — The Team Behind the Tarjiha Masjid App',
  description:
    'Tarjiha helps masjids share accurate prayer & iqamah timings, send notifications, manage committee members and run events — built with care, amanah and respect for your community’s data.',
  alternates: { canonical: '/about' },
};

const values = [
  {
    icon: ShieldIcon,
    title: 'Amanah over analytics',
    body: 'Your community’s data is a trust. We don’t sell it, mine it or use it for ads — notifications go out on your mosque’s behalf, and nothing else.',
  },
  {
    icon: SparklesIcon,
    title: 'Accuracy is worship-critical',
    body: 'A wrong iqamah time isn’t a bug, it’s a missed takbir. We obsess over calculation methods, time zones, Hijri dates and offline reliability so your community never guesses.',
  },
  {
    icon: GlobeIcon,
    title: 'Built for the whole ummah',
    body: 'Three languages with full right-to-left support, light and dark themes, and a free plan that stays free — for the small jamaʿat and the city markaz alike.',
  },
];

export default function AboutPage() {
  return (
    <>
      <section className="mx-auto max-w-3xl px-6 py-20">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          About
        </p>
        <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
          Built for the ummah, with amanah.
        </h1>
        <div className="mt-6 space-y-5 text-neutral-600 dark:text-neutral-400">
          <p>
            <strong className="font-semibold text-neutral-900 dark:text-neutral-100">
              Tarjiha
            </strong>{' '}
            comes from <em>tarjīḥ</em> — the act of weighing matters and giving
            preference to what matters most. That&apos;s the product in one
            word: helping mosques and worshippers put first things first.
          </p>
          <p>
            Tarjiha is a calm, focused mosque management system and community
            app in one. We help imams, trustees and committee members publish
            accurate prayer &amp; iqamah timings, keep their community
            informed with events and announcements, and organise the volunteer
            team — without juggling spreadsheets, WhatsApp groups and
            printouts. And we give worshippers an app worth opening every day:
            prayer times, location-aware adhan reminders, qibla, adhkar and
            questions answered by verified scholars.
          </p>
          <p>
            We&apos;re a small team building this in close collaboration with
            masjids worldwide, one committee at a time.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-12">
        <div className="grid gap-6 md:grid-cols-3">
          {values.map((v) => (
            <div
              key={v.title}
              className="rounded-2xl border border-neutral-200/70 bg-white p-7 dark:border-white/10 dark:bg-neutral-950"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900/40">
                <v.icon className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-base font-semibold text-neutral-950 dark:text-white">
                {v.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                {v.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-6 pb-20">
        <div className="rounded-2xl border border-neutral-200/70 bg-neutral-50 p-8 dark:border-white/10 dark:bg-neutral-950/40">
          <h2 className="text-lg font-semibold text-neutral-950 dark:text-white">
            Want to bring Tarjiha to your masjid?
          </h2>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            We&apos;ll walk your committee through claiming your mosque,
            setting up the timetable and inviting the team. Email{' '}
            <a
              href="mailto:hello@tarjiha.com"
              className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
            >
              hello@tarjiha.com
            </a>{' '}
            or explore{' '}
            <Link
              href="/features"
              className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
            >
              everything the app does
            </Link>
            .
          </p>
        </div>
      </section>

      <JsonLd data={breadcrumbJsonLd([{ name: 'About', path: '/about' }])} />
    </>
  );
}
