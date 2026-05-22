// Tarjiha — stripe-portal Edge Function
//
// Returns a Stripe Billing Portal session URL for a mosque's subscription.
// Caller must be authenticated AND hold `billing.manage` on the mosque.
//
// POST body: { mosque_id: string, return_url?: string }
// Response : { url: string }
//
// Required env:
//   STRIPE_SECRET_KEY          — sk_live_... or sk_test_...
//   BILLING_RETURN_URL         — fallback return URL (e.g. https://tarjiha.com/portal/return)
//   SUPABASE_URL               — auto-injected
//   SUPABASE_SERVICE_ROLE_KEY  — auto-injected
//
// Deploy: `supabase functions deploy stripe-portal`
//   (JWT verification ON — we need the caller's identity.)

import Stripe from 'npm:stripe@17';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const STRIPE_SECRET = Deno.env.get('STRIPE_SECRET_KEY')!;
const DEFAULT_RETURN_URL =
  Deno.env.get('BILLING_RETURN_URL') ?? 'https://tarjiha.com/portal/return';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const stripe = new Stripe(STRIPE_SECRET, { apiVersion: '2026-04-22.dahlia' });

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...CORS },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const authHeader = req.headers.get('authorization');
  if (!authHeader) return json({ error: 'unauthenticated' }, 401);

  let body: { mosque_id?: string; return_url?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  const mosqueId = body.mosque_id;
  if (!mosqueId) return json({ error: 'mosque_id_required' }, 400);

  // Caller-scoped client to verify identity + permissions via RLS-aware RPC.
  const userClient = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false },
    global: { headers: { Authorization: authHeader } },
  });

  const { data: userRes, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userRes.user) return json({ error: 'unauthenticated' }, 401);

  const { data: perms, error: permErr } = await userClient.rpc(
    'my_mosque_permissions',
    { p_mosque: mosqueId },
  );
  if (permErr) return json({ error: permErr.message }, 500);
  const row = perms?.[0] as { permissions?: string[] } | undefined;
  if (!row?.permissions?.includes('billing.manage')) {
    return json({ error: 'forbidden' }, 403);
  }

  // Service-role client to read stripe_customer_id (RLS-bypassed lookup).
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false },
  });
  const { data: sub, error: subErr } = await admin
    .from('subscriptions')
    .select('stripe_customer_id')
    .eq('mosque_id', mosqueId)
    .maybeSingle();
  if (subErr) return json({ error: subErr.message }, 500);
  if (!sub?.stripe_customer_id) {
    return json({ error: 'no_subscription' }, 404);
  }

  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: sub.stripe_customer_id,
      return_url: body.return_url ?? DEFAULT_RETURN_URL,
    });
    return json({ url: session.url });
  } catch (err) {
    return json({ error: (err as Error).message }, 502);
  }
});
