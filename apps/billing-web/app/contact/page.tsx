import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Contact' };

export default function ContactPage() {
  return (
    <section className="mx-auto max-w-2xl px-6 py-20">
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
        Contact
      </p>
      <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
        Talk to us about Enterprise.
      </h1>
      <p className="mt-4 text-neutral-600 dark:text-neutral-400">
        For multi-masjid organisations, trusts and federations, or bespoke
        deployments, email{' '}
        <a
          href="mailto:hello@tarjiha.com"
          className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
        >
          hello@tarjiha.com
        </a>
        . We&apos;ll get back within one business day, in shaa Allah.
      </p>
    </section>
  );
}
