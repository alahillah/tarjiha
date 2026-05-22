import { notFound } from 'next/navigation';
import { PLANS, type PlanTier } from '@/lib/plans';
import { CheckoutForm } from './CheckoutForm';

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ tier: string }>;
}) {
  const { tier } = await params;
  const plan = PLANS.find((p) => p.tier === (tier as PlanTier));
  if (!plan || plan.tier === 'free') notFound();
  if (plan.tier === 'custom') {
    return (
      <main style={{ maxWidth: 640, margin: '0 auto', padding: '64px 24px' }}>
        <h1>Custom plan</h1>
        <p>Please <a href="/contact">contact us</a> to discuss a custom plan.</p>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '64px 24px' }}>
      <a href="/#pricing">← Back to pricing</a>
      <h1 style={{ marginTop: 16 }}>Checkout — {plan.name}</h1>
      <p style={{ color: 'var(--muted)' }}>
        Subscribe your mosque to {plan.name}. You can cancel anytime from the customer portal.
      </p>
      <CheckoutForm tier={plan.tier} priceMonthly={plan.priceMonthly} priceYearly={plan.priceYearly} />
    </main>
  );
}
