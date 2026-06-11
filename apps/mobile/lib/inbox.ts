import { supabase } from './supabase';
import type { I18nText } from './feed';

/**
 * In-app notification inbox, modeled like WhatsApp chats: each question is one
 * thread, `user_notifications` rows accumulate per event (answer / comment /
 * reply), and a row is only marked read when the user actually scrolls its
 * node into view on the post detail screen (see useThreadReadReceipts).
 */

export type NotifKind =
  | 'announcement'
  | 'event'
  | 'iqamah_change'
  | 'system'
  | 'feed_answer'
  | 'feed_question'
  | 'feed_comment'
  | 'feed_reply';

/** One inbox row — a question ("group chat") with its unread tally. */
export interface NotificationThread {
  post_id: string;
  post_title: I18nText;
  latest_title: I18nText;
  latest_kind: NotifKind;
  latest_created_at: string;
  unread_count: number;
  /** Oldest unread row's anchor (comment id) — "jump to first unread". */
  first_unread_anchor: string | null;
}

/** An unread row for one post — what the thread screen watches for visibility. */
export interface UnreadPostNotification {
  id: string;
  kind: NotifKind;
  anchor: string | null;
}

export async function listNotificationThreads(
  before?: string | null,
  limit = 30,
): Promise<NotificationThread[]> {
  // Name cast needed until types.gen.ts is regenerated after `db push`.
  const { data, error } = await supabase.rpc(
    'list_notification_threads' as never,
    {
      p_limit: limit,
      p_before: before ?? null,
    } as never,
  );
  if (error) throw error;
  return (data ?? []) as unknown as NotificationThread[];
}

/** Bell badge — number of questions with unread activity. */
export async function getUnreadThreadCount(): Promise<number> {
  // Name cast needed until types.gen.ts is regenerated after `db push`.
  const { data, error } = await supabase.rpc('get_unread_thread_count' as never, {} as never);
  if (error) throw error;
  return (data as unknown as number) ?? 0;
}

export async function listUnreadForPost(postId: string): Promise<UnreadPostNotification[]> {
  const { data, error } = await supabase
    .from('user_notifications' as never)
    .select('id, kind, data')
    .eq('post_id', postId)
    .is('read_at', null);
  if (error) throw error;
  const rows = (data ?? []) as unknown as {
    id: string;
    kind: NotifKind;
    data: { anchor?: string } | null;
  }[];
  return rows.map((r) => ({ id: r.id, kind: r.kind, anchor: r.data?.anchor ?? null }));
}

export async function markNotificationsRead(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  // Name cast needed until types.gen.ts is regenerated after `db push`.
  const { error } = await supabase.rpc('mark_notifications_read' as never, {
    p_ids: ids,
  } as never);
  if (error) throw error;
}

export async function markAllNotificationsRead(): Promise<void> {
  // Name cast needed until types.gen.ts is regenerated after `db push`.
  const { error } = await supabase.rpc('mark_all_notifications_read' as never, {} as never);
  if (error) throw error;
}

/**
 * Fires on INSERTs (new activity) and UPDATEs (seen-receipts), so badge and
 * inbox counts self-correct through the same channel — including receipts
 * sent from another device.
 */
export function subscribeToUserNotifications(userId: string, onChange: () => void) {
  const channel = supabase
    .channel(`user_notifications:${userId}:${Math.random().toString(36).slice(2)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'user_notifications',
        filter: `user_id=eq.${userId}`,
      },
      () => onChange(),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}
