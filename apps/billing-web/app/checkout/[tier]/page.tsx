import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PLANS, type PlanTier } from '@/lib/plans';
import { CheckoutForm } from './CheckoutForm';

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ tier: string }>;
  searchParams: Promise<{ mosque_id?: string }>;
}) {
  const { tier } = await params;
  const { mosque_id: mosqueId } = await searchParams;
  const plan = PLANS.find((p) => p.tier === (tier as PlanTier));
  if (!plan || plan.tier === 'free') notFound();
  if (plan.tier === 'custom') {
    return (
      <section className="mx-auto max-w-2xl px-6 py-20">
        <h1 className="text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
          Custom plan
        </h1>
        <p className="mt-4 text-neutral-600 dark:text-neutral-400">
          Please <Link href="/contact" className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400">contact us</Link> to discuss an Enterprise plan tailored to your organisation.
        </p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl px-6 py-20">
      <Link
        href="/pricing"
        className="text-sm text-neutral-500 transition-colors hover:text-neutral-900 dark:hover:text-white"
      >
        ← Back to pricing
      </Link>
      <h1 className="mt-4 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
        Checkout — {plan.name}
      </h1>
      <p className="mt-3 text-neutral-600 dark:text-neutral-400">
        Subscribe your masjid to {plan.name}. You can cancel anytime from
        your Paddle subscription page.
      </p>
      <CheckoutForm
        tier={plan.tier}
        priceMonthly={plan.priceMonthly}
        priceYearly={plan.priceYearly}
        defaultMosqueId={mosqueId ?? ''}
      />
    </section>
  );
}
