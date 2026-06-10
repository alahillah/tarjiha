import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Manage billing',
  description:
    'Manage your Tarjiha Pro subscription — update payment details, change plan or cancel anytime from the customer portal.',
};

const PORTAL_LOGIN_URL = process.env.NEXT_PUBLIC_STRIPE_PORTAL_LOGIN_URL;

export default function PortalPage() {
  return (
    <section className="mx-auto max-w-2xl px-6 py-20">
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
        Billing
      </p>
      <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
        Manage your subscription.
      </h1>
      <p className="mt-4 text-neutral-600 dark:text-neutral-400">
        The fastest way to manage billing is from the Tarjiha app: open your
        mosque, go to <span className="font-medium text-neutral-900 dark:text-neutral-100">Admin → Manage billing</span>.
        That opens a secure customer portal where you can update your card,
        switch between monthly and yearly, download invoices, or cancel.
      </p>

      <div className="mt-8 space-y-4">
        {PORTAL_LOGIN_URL ? (
          <a
            href={PORTAL_LOGIN_URL}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-neutral-900 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            Open the customer portal
          </a>
        ) : null}
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Can&apos;t access the app? Email{' '}
          <a
            href="mailto:billing@tarjiha.com"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            billing@tarjiha.com
          </a>{' '}
          from the address you used at checkout and we&apos;ll send you a
          secure portal link.
        </p>
      </div>

      <div className="mt-12 rounded-2xl border border-neutral-200/70 bg-neutral-50 p-6 text-sm text-neutral-600 dark:border-white/10 dark:bg-neutral-950/40 dark:text-neutral-400">
        <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
          Good to know
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>Cancelling keeps Pro active until the end of the paid period.</li>
          <li>Plan changes are prorated automatically.</li>
          <li>
            See our <Link href="/refunds" className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400">refund policy</Link> for details on refunds.
          </li>
        </ul>
      </div>
    </section>
  );
}
