// Tarjiha — paddle-portal Edge Function
//
// Returns a Paddle subscription management URL for a mosque's subscription.
// Caller must be authenticated AND hold `billing.manage` on the mosque.
//
// POST body: { mosque_id: string }
// Response : { url: string }
//
// Required env:
//   PADDLE_API_KEY             — pdl_live_apikey_...
//   SUPABASE_URL               — auto-injected
//   SUPABASE_SERVICE_ROLE_KEY  — auto-injected
//
// Deploy: `supabase functions deploy stripe-portal`
//   (JWT verification ON — we need the caller's identity.)

import { createClient } from 'jsr:@supabase/supabase-js@2';

const PADDLE_API_KEY = Deno.env.get('PADDLE_API_KEY')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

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

  let body: { mosque_id?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  const mosqueId = body.mosque_id;
  if (!mosqueId) return json({ error: 'mosque_id_required' }, 400);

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

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false },
  });
  const { data: sub, error: subErr } = await admin
    .from('subscriptions')
    .select('paddle_subscription_id')
    .eq('mosque_id', mosqueId)
    .maybeSingle();
  if (subErr) return json({ error: subErr.message }, 500);
  if (!sub?.paddle_subscription_id) {
    return json({ error: 'no_subscription' }, 404);
  }

  try {
    const res = await fetch(
      `https://api.paddle.com/subscriptions/${sub.paddle_subscription_id}`,
      {
        headers: { Authorization: `Bearer ${PADDLE_API_KEY}` },
      },
    );
    if (!res.ok) {
      return json({ error: 'paddle_api_error' }, 502);
    }
    const paddle = (await res.json()) as {
      data: {
        management_urls?: {
          cancel?: string;
          update_payment_method?: string;
        };
      };
    };
    const cancelUrl = paddle.data.management_urls?.cancel;
    const updateUrl = paddle.data.management_urls?.update_payment_method;

    return json({ cancel_url: cancelUrl ?? null, update_url: updateUrl ?? null });
  } catch (err) {
    return json({ error: (err as Error).message }, 502);
  }
});
