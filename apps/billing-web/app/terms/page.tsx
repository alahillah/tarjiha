import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Terms' };

export default function TermsPage() {
  return (
    <section className="mx-auto max-w-3xl px-6 py-20">
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
        Terms
      </p>
      <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
        Terms of service
      </h1>
      <p className="mt-4 text-sm text-neutral-500">
        Full terms coming soon. By using Tarjiha you agree to use it lawfully
        and respect your community. Subscription plans renew automatically
        until cancelled from the customer portal.
      </p>
      <p className="mt-4 text-sm text-neutral-500">
        Questions? Email{' '}
        <a href="mailto:hello@tarjiha.com" className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400">
          hello@tarjiha.com
        </a>
        .
      </p>
    </section>
  );
}
