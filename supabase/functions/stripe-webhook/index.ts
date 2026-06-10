// Tarjiha — stripe-webhook Edge Function
//
// Verifies the Stripe signature, then upserts public.subscriptions for the
// affected mosque. The subscriptions table has an AFTER trigger that syncs
// mosques.plan_tier so feature gating in the app updates automatically.
//
// Required env (set with `supabase functions secrets set ...`):
//   STRIPE_SECRET_KEY        — sk_live_... or sk_test_...
//   STRIPE_WEBHOOK_SECRET    — whsec_... from Stripe dashboard webhook
//   SUPABASE_URL             — auto-injected
//   SUPABASE_SERVICE_ROLE_KEY — auto-injected
//
// Deploy: `supabase functions deploy stripe-webhook --no-verify-jwt`
// Then point a Stripe webhook endpoint at:
//   https://<project>.functions.supabase.co/stripe-webhook
// Events to subscribe to:
//   checkout.session.completed
//   customer.subscription.created
//   customer.subscription.updated
//   customer.subscription.deleted

import Stripe from 'npm:stripe@17';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const STRIPE_SECRET = Deno.env.get('STRIPE_SECRET_KEY')!;
const WEBHOOK_SECRET = Deno.env.get('STRIPE_WEBHOOK_SECRET')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const stripe = new Stripe(STRIPE_SECRET, { apiVersion: '2026-04-22.dahlia' });
const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, {
  auth: { persistSession: false },
});

type PlanTier = 'free' | 'pro' | 'custom';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Statuses a subscription can never leave. A terminal event for a subscription
// that has already been replaced by a newer one must not overwrite the row.
const TERMINAL_STATUSES = new Set(['canceled', 'incomplete_expired']);

function mapTier(value: string | undefined | null): PlanTier {
  if (value === 'pro' || value === 'custom') return value;
  return 'free';
}

async function upsertFromSubscription(
  sub: Stripe.Subscription,
  fallbackMosqueId?: string | null,
) {
  const mosqueId =
    sub.metadata?.mosque_id || fallbackMosqueId || null;
  if (!mosqueId) {
    console.warn('subscription has no mosque_id metadata', sub.id);
    return;
  }
  if (!UUID_RE.test(mosqueId)) {
    // Don't throw: a malformed id would make Stripe retry forever.
    console.error('subscription has invalid mosque_id', sub.id, mosqueId);
    return;
  }
  const tier = mapTier(sub.metadata?.tier);
  const item = sub.items.data[0];
  const interval = item?.price.recurring?.interval ?? null;
  const periodEnd = item?.current_period_end
    ? new Date(item.current_period_end * 1000).toISOString()
    : null;

  // One row per mosque. If the mosque already has a row for a *different*
  // subscription (re-subscribe / plan replacement), a terminal event for the
  // old subscription is stale — skip it; cleanup is handled by the id-scoped
  // delete handler. Anything else replaces the row (newest subscription wins).
  const { data: existing, error: readErr } = await supabase
    .from('subscriptions')
    .select('stripe_subscription_id')
    .eq('mosque_id', mosqueId)
    .maybeSingle();
  if (readErr) {
    console.error('existing-row lookup failed', sub.id, readErr.message);
    throw readErr;
  }
  if (
    existing &&
    existing.stripe_subscription_id !== sub.id &&
    TERMINAL_STATUSES.has(sub.status)
  ) {
    console.warn('ignoring stale terminal event for replaced sub', sub.id);
    return;
  }

  const row = {
    mosque_id: mosqueId,
    stripe_customer_id:
      typeof sub.customer === 'string' ? sub.customer : sub.customer.id,
    stripe_subscription_id: sub.id,
    tier,
    status: sub.status,
    interval,
    current_period_end: periodEnd,
    cancel_at_period_end: sub.cancel_at_period_end ?? false,
  };

  const { error } = await supabase
    .from('subscriptions')
    .upsert(row, { onConflict: 'mosque_id' });

  if (error) {
    console.error('upsert failed', sub.id, error.message);
    throw error;
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  if (session.mode !== 'subscription' || !session.subscription) return;
  const sub = await stripe.subscriptions.retrieve(
    typeof session.subscription === 'string'
      ? session.subscription
      : session.subscription.id,
  );
  await upsertFromSubscription(
    sub,
    session.client_reference_id ?? session.metadata?.mosque_id ?? null,
  );
}

async function handleSubscriptionDeleted(sub: Stripe.Subscription) {
  const { error } = await supabase
    .from('subscriptions')
    .delete()
    .eq('stripe_subscription_id', sub.id);
  if (error) {
    console.error('delete failed', sub.id, error.message);
    throw error;
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('method_not_allowed', { status: 405 });
  }
  const sig = req.headers.get('stripe-signature');
  if (!sig) return new Response('missing_signature', { status: 400 });

  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      raw,
      sig,
      WEBHOOK_SECRET,
    );
  } catch (err) {
    console.error('signature verification failed', (err as Error).message);
    return new Response('invalid_signature', { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await upsertFromSubscription(event.data.object as Stripe.Subscription);
        break;
      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;
      default:
        // ignored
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
