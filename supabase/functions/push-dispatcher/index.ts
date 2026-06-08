// Tarjiha — push-dispatcher Edge Function
//
// Pulls pending rows from `notifications_queue` whose scheduled_at <= now(),
// resolves the audience to a set of devices, pushes via Expo Push (chunked),
// and writes back sent/partial/failed status with error details.

import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const EXPO_ENDPOINT = 'https://exp.host/--/api/v2/push/send';
const EXPO_CHUNK = 100;
const DEFAULT_LIMIT = 50;
const MAX_ATTEMPTS = 5;

type Audience = 'all_members' | 'admins' | 'role' | 'user';
type Locale = 'en' | 'ar' | 'ur';
type Kind =
  | 'announcement'
  | 'event'
  | 'iqamah_change'
  | 'system'
  | 'feed_answer'
  | 'feed_question'
  | 'feed_comment'
  | 'feed_reply';

type QueueRow = {
  id: string;
  mosque_id: string;
  kind: Kind;
  audience: Audience;
  audience_role: string | null;
  target_user_id: string | null;
  title: Record<string, string>;
  body: Record<string, string>;
  data: Record<string, unknown>;
  priority: 'default' | 'high';
  attempts: number;
};

type Device = {
  user_id: string;
  expo_push_token: string;
  locale: string | null;
};

function pickLocale(locale: string | null | undefined): Locale {
  const l = (locale ?? '').slice(0, 2).toLowerCase();
  if (l === 'ar' || l === 'ur') return l;
  return 'en';
}

function localize(map: Record<string, string>, locale: Locale): string {
  return map[locale] ?? map.en ?? Object.values(map)[0] ?? '';
}

async function resolveUserIds(
  supabase: ReturnType<typeof createClient>,
  row: QueueRow,
): Promise<string[]> {
  if (row.audience === 'user' && row.target_user_id) return [row.target_user_id];

  if (row.audience === 'admins' || row.audience === 'role') {
    let q = supabase
      .from('mosque_admins')
      .select('user_id')
      .eq('mosque_id', row.mosque_id);
    if (row.audience === 'role' && row.audience_role) q = q.eq('role', row.audience_role);
    const { data, error } = await q;
    if (error) throw error;
    return ((data ?? []) as { user_id: string }[]).map((r) => r.user_id);
  }

  // all_members
  const { data, error } = await supabase
    .from('mosque_members')
    .select('user_id')
    .eq('mosque_id', row.mosque_id);
  if (error) throw error;
  return ((data ?? []) as { user_id: string }[]).map((r) => r.user_id);
}

async function loadDevices(
  supabase: ReturnType<typeof createClient>,
  userIds: string[],
): Promise<Device[]> {
  if (userIds.length === 0) return [];
  const { data, error } = await supabase
    .from('devices')
    .select('user_id, expo_push_token, locale')
    .in('user_id', userIds);
  if (error) throw error;
  return ((data ?? []) as Device[]).filter((d) => !!d.expo_push_token);
}

type ExpoMessage = {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  priority: 'default' | 'high';
  sound: 'default' | null;
  channelId?: string;
};

type ExpoTicket =
  | { status: 'ok'; id: string }
  | { status: 'error'; message: string; details?: Record<string, unknown> };

async function pushExpoChunks(messages: ExpoMessage[]): Promise<ExpoTicket[]> {
  const tickets: ExpoTicket[] = [];
  for (let i = 0; i < messages.length; i += EXPO_CHUNK) {
    const chunk = messages.slice(i, i + EXPO_CHUNK);
    const resp = await fetch(EXPO_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(chunk),
    });
    const json = (await resp.json()) as { data?: ExpoTicket[]; errors?: unknown };
    if (json.data) tickets.push(...json.data);
    else
      tickets.push(
        ...chunk.map(() => ({
          status: 'error' as const,
          message: JSON.stringify(json.errors ?? json),
        })),
      );
  }
  return tickets;
}

async function processRow(
  supabase: ReturnType<typeof createClient>,
  row: QueueRow,
): Promise<{ status: 'sent' | 'partial' | 'failed' | 'skipped'; lastError: string | null }> {
  const userIds = await resolveUserIds(supabase, row);
  const devices = await loadDevices(supabase, userIds);

  if (devices.length === 0) {
    // No recipients — not a real send; don't inflate delivery metrics.
    return { status: 'skipped', lastError: null };
  }

  const messages: ExpoMessage[] = devices.map((d) => {
    const loc = pickLocale(d.locale);
    return {
      to: d.expo_push_token,
      title: localize(row.title, loc),
      body: localize(row.body, loc),
      data: { ...row.data, mosqueId: row.mosque_id, kind: row.kind },
      priority: row.priority,
      sound: 'default',
      channelId: 'announcements',
    };
  });

  const tickets = await pushExpoChunks(messages);
  let ok = 0;
  let err = 0;
  const errMsgs: string[] = [];
  tickets.forEach((tk) => {
    if (tk.status === 'ok') ok++;
    else {
      err++;
      if (errMsgs.length < 3) errMsgs.push(tk.message);
    }
  });

  if (err === 0) return { status: 'sent', lastError: null };
  if (ok === 0) return { status: 'failed', lastError: errMsgs.join('; ') };
  return { status: 'partial', lastError: errMsgs.join('; ') };
}

Deno.serve(async (req) => {
  try {
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const limit: number = body?.limit ?? DEFAULT_LIMIT;
    const queueId: string | undefined = body?.queueId;

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, {
      auth: { persistSession: false },
    });

    let query = supabase
      .from('notifications_queue')
      .select('*')
      .eq('status', 'pending')
      .lte('scheduled_at', new Date().toISOString())
      .lt('attempts', MAX_ATTEMPTS)
      .order('scheduled_at', { ascending: true })
      .limit(limit);
    if (queueId) query = query.eq('id', queueId);

    const { data: rows, error } = await query;
    if (error) throw error;

    const results: { id: string; status: string }[] = [];
    for (const row of (rows ?? []) as QueueRow[]) {
      const attempts = row.attempts + 1;
      try {
        const { status, lastError } = await processRow(supabase, row);
        await supabase
          .from('notifications_queue')
          .update({
            status,
            sent_at:
              status === 'sent' || status === 'partial' ? new Date().toISOString() : null,
            attempts,
            last_error: lastError,
          })
          .eq('id', row.id);
        results.push({ id: row.id, status });
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        const failed = attempts >= MAX_ATTEMPTS;
        await supabase
          .from('notifications_queue')
          .update({
            status: failed ? 'failed' : 'pending',
            attempts,
            last_error: message,
          })
          .eq('id', row.id);
        results.push({ id: row.id, status: failed ? 'failed' : 'retry' });
      }
    }

    return new Response(JSON.stringify({ processed: results.length, results }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
