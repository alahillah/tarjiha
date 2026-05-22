import type { Database } from '@tarjiha/supabase';

import { supabase } from './supabase';

type MosqueRole = Database['public']['Enums']['mosque_role'];
type Json = Database['public']['Tables']['notifications_queue']['Row']['title'];

export type NotifKind = 'announcement' | 'event' | 'iqamah_change' | 'system';
export type NotifAudience = 'all_members' | 'admins' | 'role' | 'user';
export type LocalizedText = { en: string; ar?: string; ur?: string };

export type EnqueueInput = {
  mosqueId: string;
  kind: NotifKind;
  audience: NotifAudience;
  audienceRole?: MosqueRole;
  targetUserId?: string;
  title: LocalizedText;
  body: LocalizedText;
  data?: Record<string, unknown>;
  priority?: 'default' | 'high';
  scheduledAt?: Date;
};

export type QueuedNotification = {
  id: string;
  mosqueId: string;
  kind: NotifKind;
  audience: NotifAudience;
  title: LocalizedText;
  body: LocalizedText;
  scheduledAt: string;
  sentAt: string | null;
  status: 'pending' | 'sent' | 'partial' | 'failed';
  attempts: number;
  lastError: string | null;
};

type Row = {
  id: string;
  mosque_id: string;
  kind: NotifKind;
  audience: NotifAudience;
  title: LocalizedText;
  body: LocalizedText;
  scheduled_at: string;
  sent_at: string | null;
  status: 'pending' | 'sent' | 'partial' | 'failed';
  attempts: number;
  last_error: string | null;
};

function rowToQueued(r: Row): QueuedNotification {
  return {
    id: r.id,
    mosqueId: r.mosque_id,
    kind: r.kind,
    audience: r.audience,
    title: r.title,
    body: r.body,
    scheduledAt: r.scheduled_at,
    sentAt: r.sent_at,
    status: r.status,
    attempts: r.attempts,
    lastError: r.last_error,
  };
}

export async function enqueueNotification(input: EnqueueInput): Promise<QueuedNotification> {
  const { data, error } = await supabase
    .from('notifications_queue')
    .insert({
      mosque_id: input.mosqueId,
      kind: input.kind,
      audience: input.audience,
      audience_role: input.audienceRole ?? null,
      target_user_id: input.targetUserId ?? null,
      title: input.title as unknown as Json,
      body: input.body as unknown as Json,
      data: (input.data ?? {}) as unknown as Json,
      priority: input.priority ?? 'high',
      scheduled_at: (input.scheduledAt ?? new Date()).toISOString(),
    })
    .select('*')
    .single();
  if (error) throw error;
  return rowToQueued(data as unknown as Row);
}

// Trigger an immediate dispatch run (don't wait for the next cron tick).
// Returns whatever the Edge Function reports.
export async function flushDispatcher(queueId?: string): Promise<unknown> {
  const { data, error } = await supabase.functions.invoke('push-dispatcher', {
    body: queueId ? { queueId } : {},
  });
  if (error) throw error;
  return data;
}

export async function listMosqueNotifications(
  mosqueId: string,
  limit = 30,
): Promise<QueuedNotification[]> {
  const { data, error } = await supabase
    .from('notifications_queue')
    .select('*')
    .eq('mosque_id', mosqueId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return ((data ?? []) as unknown as Row[]).map(rowToQueued);
}

export async function deletePendingNotification(id: string): Promise<void> {
  const { error } = await supabase.from('notifications_queue').delete().eq('id', id);
  if (error) throw error;
}
