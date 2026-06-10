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

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Confirms the mosque exists before we attach a paid subscription to it, so
// typos can't produce orphaned payments. Fails open if Supabase env is absent
// (UUID-format validation still applies).
async function mosqueExists(mosqueId: string): Promise<boolean> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return true;
  try {
    const res = await fetch(
      `${url}/rest/v1/mosques?id=eq.${mosqueId}&select=id&limit=1`,
      {
        headers: { apikey: key, authorization: `Bearer ${key}` },
        cache: 'no-store',
      },
    );
    if (!res.ok) return true;
    const rows = (await res.json()) as unknown[];
    return rows.length > 0;
  } catch {
    return true;
  }
}

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const { tier, interval = 'monthly', email } = body;
  const mosqueId = body.mosqueId?.trim();

  if (!tier || (tier !== 'pro' && tier !== 'custom' && tier !== 'free')) {
    return NextResponse.json({ error: 'invalid_tier' }, { status: 400 });
  }
  if (tier === 'free') {
    return NextResponse.json({ error: 'free_no_checkout' }, { status: 400 });
  }
  if (tier === 'custom') {
    return NextResponse.json({ url: '/contact' }, { status: 200 });
  }

  // The mosque id links the payment to the entitlement; without a valid one
  // the webhook can't unlock Pro and the customer pays for nothing.
  if (!mosqueId) {
    return NextResponse.json(
      { error: 'mosque_id_required', message: 'Please enter your Mosque ID (find it in the app under Admin).' },
      { status: 400 },
    );
  }
  if (!UUID_RE.test(mosqueId)) {
    return NextResponse.json(
      { error: 'invalid_mosque_id', message: 'That Mosque ID does not look right. Copy it from the app under Admin.' },
      { status: 400 },
    );
  }
  if (!(await mosqueExists(mosqueId))) {
    return NextResponse.json(
      { error: 'mosque_not_found', message: 'No mosque found with that ID. Copy it from the app under Admin.' },
      { status: 404 },
    );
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
        mosque_id: mosqueId,
      },
      subscription_data: {
        metadata: {
          tier,
          interval,
          mosque_id: mosqueId,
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
