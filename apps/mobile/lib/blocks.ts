import { supabase } from './supabase';

export interface UserBlock {
  id: string;
  blocked_id: string;
  display_name: string | null;
  created_at: string;
}

export async function blockUser(blockedId: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');
  const { error } = await supabase
    .from('user_blocks' as never)
    .insert({ blocker_id: user.id, blocked_id: blockedId } as never);
  if (error) throw error;
}

export async function unblockUser(blockedId: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');
  const { error } = await supabase
    .from('user_blocks' as never)
    .delete()
    .eq('blocker_id', user.id)
    .eq('blocked_id', blockedId);
  if (error) throw error;
}

export async function listBlockedUsers(): Promise<UserBlock[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase
    .from('user_blocks' as never)
    .select('id, blocked_id, created_at')
    .eq('blocker_id', user.id)
    .order('created_at', { ascending: false });
  if (error) throw error;

  const blocks = (data ?? []) as Array<{ id: string; blocked_id: string; created_at: string }>;
  if (blocks.length === 0) return [];

  const ids = blocks.map((b) => b.blocked_id);
  const { data: profiles } = await supabase
    .from('profiles' as never)
    .select('id, display_name')
    .in('id', ids);

  const nameMap = new Map(
    ((profiles ?? []) as Array<{ id: string; display_name: string | null }>).map(
      (p) => [p.id, p.display_name],
    ),
  );

  return blocks.map((b) => ({
    id: b.id,
    blocked_id: b.blocked_id,
    display_name: nameMap.get(b.blocked_id) ?? null,
    created_at: b.created_at,
  }));
}

export async function isUserBlocked(blockedId: string): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase
    .from('user_blocks' as never)
    .select('id')
    .eq('blocker_id', user.id)
    .eq('blocked_id', blockedId)
    .maybeSingle();
  return !!data;
}
