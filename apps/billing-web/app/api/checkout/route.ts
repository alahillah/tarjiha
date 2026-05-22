import { NextResponse } from 'next/server';
import { getPriceId, getStripe } from '@/lib/stripe';
import type { BillingInterval, PlanTier } from '@/lib/plans';

export const runtime = 'nodejs';

type Body = {
  tier: PlanTier;
  interval?: BillingInterval;
  mosqueId?: string;
  email?: string;
};

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const { tier, interval = 'monthly', mosqueId, email } = body;

  if (!tier || (tier !== 'pro' && tier !== 'custom' && tier !== 'free')) {
    return NextResponse.json({ error: 'invalid_tier' }, { status: 400 });
  }
  if (tier === 'free') {
    return NextResponse.json({ error: 'free_no_checkout' }, { status: 400 });
  }
  if (tier === 'custom') {
    return NextResponse.json({ url: '/contact' }, { status: 200 });
  }

  const priceId = getPriceId(tier, interval);
  if (!priceId) {
    return NextResponse.json(
      { error: 'price_not_configured', tier, interval },
      { status: 500 },
    );
  }

  const origin =
    req.headers.get('origin') ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    'http://localhost:3001';

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      customer_email: email,
      client_reference_id: mosqueId,
      metadata: {
        tier,
        interval,
        mosque_id: mosqueId ?? '',
      },
      subscription_data: {
        metadata: {
          tier,
          interval,
          mosque_id: mosqueId ?? '',
        },
      },
      allow_promotion_codes: true,
      automatic_tax: { enabled: true },
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout/cancelled`,
    });

    if (!session.url) {
      return NextResponse.json({ error: 'no_session_url' }, { status: 500 });
    }
    return NextResponse.json({ url: session.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown';
    return NextResponse.json({ error: 'stripe_error', message }, { status: 500 });
  }
}
