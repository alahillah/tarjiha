import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'About' };

export default function AboutPage() {
  return (
    <section className="mx-auto max-w-3xl px-6 py-20">
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
        About
      </p>
      <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
        Built for the ummah, with amanah.
      </h1>
      <div className="mt-6 space-y-5 text-neutral-600 dark:text-neutral-400">
        <p>
          Tarjiha is a calm, focused operating system for the modern masjid.
          We help imams, trustees and committee members publish accurate
          prayer timings, keep their community informed, and run events —
          without juggling spreadsheets, WhatsApp groups and printouts.
        </p>
        <p>
          We&apos;re a small team building this in close collaboration with
          masjids worldwide. Our values are simple: respect for the deen,
          respect for your community&apos;s data, and software that just
          works.
        </p>
        <p>
          Have feedback or want to bring Tarjiha to your masjid?{' '}
          <a
            href="mailto:hello@tarjiha.com"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            hello@tarjiha.com
          </a>
          .
        </p>
      </div>
    </section>
  );
}
