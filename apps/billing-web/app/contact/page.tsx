import type { Metadata } from 'next';
import Link from 'next/link';
import { breadcrumbJsonLd, JsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Contact — Talk to the Tarjiha Team',
  description:
    'Questions about the Tarjiha mosque management system, Masjid Pro, Enterprise for multi-masjid organisations, or support? Email hello@tarjiha.com — we reply within one business day.',
  alternates: { canonical: '/contact' },
};

const reasons = [
  {
    title: 'Enterprise & multi-masjid organisations',
    body: 'Running several masjids under one trust or federation? We offer volume pricing, hands-on onboarding, timetable migration and custom invoicing.',
  },
  {
    title: 'Support & billing',
    body: 'Anything about your subscription, the billing portal, or the app itself — we answer fast. You can also manage your plan directly in the billing portal.',
  },
  {
    title: 'Scholars & partnerships',
    body: 'A sheikh interested in answering community questions, or an organisation that wants to work with us? We’d love to hear from you.',
  },
];

export default function ContactPage() {
  return (
    <>
      <section className="mx-auto max-w-3xl px-6 py-20">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          Contact
        </p>
        <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
          Talk to us.
        </h1>
        <p className="mt-4 text-neutral-600 dark:text-neutral-400">
          Email{' '}
          <a
            href="mailto:hello@tarjiha.com"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            hello@tarjiha.com
          </a>{' '}
          and we&apos;ll get back within one business day, in shaa Allah.
        </p>

        <div className="mt-10 space-y-4">
          {reasons.map((r) => (
            <div
              key={r.title}
              className="rounded-2xl border border-neutral-200/70 bg-white p-6 dark:border-white/10 dark:bg-neutral-950"
            >
              <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
                {r.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                {r.body}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-8 text-sm text-neutral-500">
          Existing subscriber?{' '}
          <Link
            href="/portal"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            Open the billing portal
          </Link>{' '}
          to update payment details, switch plans or cancel.
        </p>
      </section>

      <JsonLd data={breadcrumbJsonLd([{ name: 'Contact', path: '/contact' }])} />
    </>
  );
}
