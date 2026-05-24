import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy' };

export default function PrivacyPage() {
  return (
    <section className="mx-auto max-w-3xl px-6 py-20">
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
        Privacy
      </p>
      <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
        Privacy policy
      </h1>
      <p className="mt-4 text-sm text-neutral-500">
        Full policy coming soon. In short: we don&apos;t sell your data, we
        don&apos;t share community member data, and payments are processed
        by Stripe — we never store card numbers.
      </p>
      <p className="mt-4 text-sm text-neutral-500">
        Questions? Email{' '}
        <a href="mailto:privacy@tarjiha.com" className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400">
          privacy@tarjiha.com
        </a>
        .
      </p>
    </section>
  );
}
