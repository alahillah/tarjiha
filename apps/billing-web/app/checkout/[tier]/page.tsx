import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PLANS, type PlanTier } from '@/lib/plans';

export default async function CheckoutPage({ params }: { params: Promise<{ tier: string }> }) {
  const { tier } = await params;
  const plan = PLANS.find((p) => p.tier === (tier as PlanTier));
  if (!plan || plan.tier === 'custom') notFound();

  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '64px 24px' }}>
      <Link href="/#pricing">← Back to pricing</Link>
      <h1 style={{ marginTop: 16 }}>Checkout — {plan.name}</h1>
      <p style={{ color: 'var(--muted)' }}>
        Stripe Checkout will be wired up in the next step (`stripe-checkout` todo). For now this
        page confirms the plan selection and renders the summary.
      </p>
      <div
        style={{
          marginTop: 24,
          padding: 24,
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 12,
        }}
      >
        <h2 style={{ margin: 0 }}>{plan.name}</h2>
        <p style={{ marginTop: 4, color: 'var(--muted)' }}>{plan.tagline}</p>
        <p style={{ fontSize: 28, fontWeight: 700, marginTop: 16 }}>
          {plan.priceMonthly === 0 ? 'Free' : `$${plan.priceMonthly}/month`}
        </p>
      </div>
    </main>
  );
}
