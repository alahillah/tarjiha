import { NextResponse } from 'next/server';
import { getPriceId } from '@/lib/paddle';
import type { BillingInterval, PlanTier } from '@/lib/plans';

export const runtime = 'nodejs';

type Body = {
  tier: PlanTier;
  interval?: BillingInterval;
  mosqueId?: string;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  const { tier, interval = 'monthly' } = body;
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

  return NextResponse.json({ priceId, mosqueId });
}
