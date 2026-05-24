import { supabase } from './supabase';
import type { Database } from '@tarjiha/supabase';

export type Announcement =
  Database['public']['Tables']['announcements']['Row'];
export type NotifAudience = Database['public']['Enums']['notif_audience'];
export type MosqueRole = Database['public']['Enums']['mosque_role'];

export type I18nText = { en?: string; ar?: string; ur?: string };

export async function listAnnouncements(
  mosqueId: string,
  includeExpired = false,
): Promise<Announcement[]> {
  const { data, error } = await supabase.rpc('list_mosque_announcements', {
    p_mosque: mosqueId,
    p_include_expired: includeExpired,
  });
  if (error) throw error;
  return data ?? [];
}

export async function createAnnouncement(input: {
  mosqueId: string;
  title: I18nText;
  body?: I18nText;
  publishAt?: string | null;
  expiresAt?: string | null;
  audience?: NotifAudience;
  audienceRole?: MosqueRole | null;
  pinned?: boolean;
  push?: boolean;
}) {
  const { error } = await supabase.rpc('create_announcement', {
    p_mosque: input.mosqueId,
    p_title: input.title,
    p_body: input.body ?? {},
    p_publish_at: input.publishAt ?? null,
    p_expires_at: input.expiresAt ?? null,
    p_audience: input.audience ?? 'all_members',
    p_audience_role: input.audienceRole ?? null,
    p_pinned: Boolean(input.pinned),
    p_push: input.push ?? true,
  } as never);
  if (error) throw error;
}

export async function updateAnnouncement(input: {
  id: string;
  title?: I18nText;
  body?: I18nText;
  publishAt?: string | null;
  expiresAt?: string | null;
  audience?: NotifAudience;
  audienceRole?: MosqueRole | null;
  pinned?: boolean;
  push?: boolean;
}) {
  const { error } = await supabase.rpc('update_announcement', {
    p_id: input.id,
    p_title: input.title ?? null,
    p_body: input.body ?? null,
    p_publish_at: input.publishAt ?? null,
    p_expires_at: input.expiresAt ?? null,
    p_audience: input.audience ?? null,
    p_audience_role: input.audienceRole ?? null,
    p_pinned: input.pinned ?? null,
    p_push: input.push ?? false,
  } as never);
  if (error) throw error;
}

export async function deleteAnnouncement(id: string) {
  const { error } = await supabase.rpc('delete_announcement', { p_id: id });
  if (error) throw error;
}

export function subscribeToAnnouncements(
  mosqueId: string,
  onChange: () => void,
) {
  // Use a unique channel name per subscription instance so React Strict Mode's
  // double-mount doesn't try to .on() an already-subscribed channel.
  const channel = supabase
    .channel(`announcements:${mosqueId}:${Math.random().toString(36).slice(2)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'announcements',
        filter: `mosque_id=eq.${mosqueId}`,
      },
      () => onChange(),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}
