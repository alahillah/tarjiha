// Tarjiha — paddle-webhook Edge Function
//
// Verifies the Paddle webhook signature, then upserts public.subscriptions for
// the affected mosque. The subscriptions table has an AFTER trigger that syncs
// mosques.plan_tier so feature gating in the app updates automatically.
//
// Required env (set with `supabase functions secrets set ...`):
//   PADDLE_WEBHOOK_SECRET_KEY  — from Paddle dashboard → Notifications
//   SUPABASE_URL               — auto-injected
//   SUPABASE_SERVICE_ROLE_KEY  — auto-injected
//
// Deploy: `supabase functions deploy paddle-webhook --no-verify-jwt`
// Then create a notification destination in Paddle pointing at:
//   https://<project>.functions.supabase.co/paddle-webhook
// Events to subscribe to:
//   subscription.created
//   subscription.updated
//   subscription.canceled

import { createClient } from 'jsr:@supabase/supabase-js@2';

const WEBHOOK_SECRET = Deno.env.get('PADDLE_WEBHOOK_SECRET_KEY')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, {
  auth: { persistSession: false },
});

type PlanTier = 'free' | 'pro' | 'custom';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ACTIVE_STATUSES = new Set(['active', 'trialing', 'past_due']);

function mapTier(value: string | undefined | null): PlanTier {
  if (value === 'pro' || value === 'custom') return value;
  // Default to 'pro' for any active subscription — if someone went through
  // checkout and paid, they purchased Pro. 'free' would be wrong here.
  return 'pro';
}

function mapStatus(paddleStatus: string): string {
  const mapping: Record<string, string> = {
    active: 'active',
    trialing: 'trialing',
    past_due: 'past_due',
    canceled: 'canceled',
    paused: 'paused',
  };
  return mapping[paddleStatus] ?? paddleStatus;
}

async function verifySignature(rawBody: string, signature: string): Promise<boolean> {
  // Paddle signature format: ts=TIMESTAMP;h1=HASH
  const parts = signature.split(';').reduce((acc, part) => {
    const [key, val] = part.split('=');
    acc[key] = val;
    return acc;
  }, {} as Record<string, string>);

  const ts = parts['ts'];
  const h1 = parts['h1'];
  if (!ts || !h1) return false;

  const signedPayload = `${ts}:${rawBody}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(WEBHOOK_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(signedPayload));
  const expected = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return h1 === expected;
}

type PaddleSubscription = {
  id: string;
  status: string;
  customer_id: string;
  custom_data?: { mosque_id?: string; tier?: string } | null;
  items: Array<{
    price: { billing_cycle?: { interval: string } | null };
  }>;
  current_billing_period?: { ends_at: string } | null;
  scheduled_change?: { action: string } | null;
  management_urls?: { cancel: string; update_payment_method: string } | null;
};

async function upsertFromSubscription(sub: PaddleSubscription) {
  const mosqueId = sub.custom_data?.mosque_id ?? null;
  if (!mosqueId) {
    console.warn('subscription has no mosque_id custom_data', sub.id);
    return;
  }
  if (!UUID_RE.test(mosqueId)) {
    console.error('subscription has invalid mosque_id', sub.id, mosqueId);
    return;
  }

  const tier = mapTier(sub.custom_data?.tier);
  const status = mapStatus(sub.status);
  const interval = sub.items[0]?.price.billing_cycle?.interval ?? null;
  const periodEnd = sub.current_billing_period?.ends_at ?? null;
  const cancelAtPeriodEnd = sub.scheduled_change?.action === 'cancel';

  const row = {
    mosque_id: mosqueId,
    paddle_customer_id: sub.customer_id,
    paddle_subscription_id: sub.id,
    tier,
    status,
    interval,
    current_period_end: periodEnd,
    cancel_at_period_end: cancelAtPeriodEnd,
  };

  const { error } = await supabase
    .from('subscriptions')
    .upsert(row, { onConflict: 'mosque_id' });

  if (error) {
    console.error('upsert failed', sub.id, error.message);
    throw error;
  }
}

async function handleSubscriptionCanceled(sub: PaddleSubscription) {
  const mosqueId = sub.custom_data?.mosque_id ?? null;
  if (!mosqueId) return;

  // If canceled status means the subscription has ended (not just scheduled),
  // delete the row so the trigger sets plan_tier back to free.
  if (sub.status === 'canceled') {
    const { error } = await supabase
      .from('subscriptions')
      .delete()
      .eq('paddle_subscription_id', sub.id);
    if (error) {
      console.error('delete failed', sub.id, error.message);
      throw error;
    }
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('method_not_allowed', { status: 405 });
  }

  const signature = req.headers.get('paddle-signature');
  if (!signature) return new Response('missing_signature', { status: 400 });

  const raw = await req.text();

  if (!(await verifySignature(raw, signature))) {
    console.error('signature verification failed');
    return new Response('invalid_signature', { status: 400 });
  }

  let event: { event_type: string; data: PaddleSubscription };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response('invalid_json', { status: 400 });
  }

  try {
    switch (event.event_type) {
      case 'subscription.created':
      case 'subscription.activated':
      case 'subscription.updated':
      case 'subscription.paused':
        await upsertFromSubscription(event.data);
        break;
      case 'subscription.canceled':
        await handleSubscriptionCanceled(event.data);
        break;
      default:
        break;
    }
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
  }

  return new Response('ok', { status: 200 });
});
