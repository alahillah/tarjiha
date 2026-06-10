import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Refund policy',
  description:
    'Tarjiha refund policy — 14-day money-back guarantee on first purchases of Tarjiha Pro, prorated handling for plan changes, and how to request a refund.',
};

export default function RefundsPage() {
  return (
    <section className="mx-auto max-w-3xl px-6 py-20">
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
        Legal
      </p>
      <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
        Refund policy.
      </h1>
      <div className="mt-6 space-y-5 text-neutral-600 dark:text-neutral-400">
        <p>
          We want every masjid to be confident subscribing to Tarjiha Pro. If
          it isn&apos;t right for your community, here is exactly how refunds
          work.
        </p>

        <h2 className="pt-2 text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          14-day money-back guarantee
        </h2>
        <p>
          If this is your mosque&apos;s first Tarjiha Pro purchase, you can
          request a full refund within 14 days of the initial payment — no
          questions asked. This applies to both monthly and yearly plans.
        </p>

        <h2 className="pt-2 text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          Renewals
        </h2>
        <p>
          Renewal charges can be refunded if you contact us within 7 days of
          the renewal date and the renewed period has not been materially
          used. To avoid unwanted renewals, you can cancel anytime from the
          customer portal — Pro stays active until the end of the period you
          already paid for.
        </p>

        <h2 className="pt-2 text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          Plan changes
        </h2>
        <p>
          Switching between monthly and yearly billing is prorated
          automatically by our payment provider, so you never pay twice for
          the same period.
        </p>

        <h2 className="pt-2 text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          How to request a refund
        </h2>
        <p>
          Email{' '}
          <a
            href="mailto:billing@tarjiha.com"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            billing@tarjiha.com
          </a>{' '}
          from the email address used at checkout, with your mosque name.
          Refunds are issued to the original payment method, usually within
          5–10 business days depending on your bank.
        </p>

        <p className="pt-2 text-sm">
          This policy does not limit any non-waivable rights you have under
          the consumer-protection laws of your country.
        </p>
      </div>
    </section>
  );
}
