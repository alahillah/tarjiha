import { supabase } from './supabase';
import type { Database } from '@tarjiha/supabase';

export type MosqueRole = Database['public']['Enums']['mosque_role'];

export type MosquePermission =
  | 'mosque.edit'
  | 'mosque.delete'
  | 'mosque.transfer'
  | 'billing.read'
  | 'billing.manage'
  | 'team.read'
  | 'team.invite'
  | 'team.role'
  | 'team.remove'
  | 'members.read'
  | 'members.remove'
  | 'prayer.edit'
  | 'prayer.override'
  | 'events.read'
  | 'events.write'
  | 'events.delete'
  | 'announcements.read'
  | 'announcements.write'
  | 'announcements.delete'
  | 'flags.resolve'
  | 'branding.edit'
  | 'insights.read';

export type MyPermissions = {
  role: MosqueRole;
  permissions: MosquePermission[];
};

export async function getMyMosquePermissions(
  mosqueId: string,
): Promise<MyPermissions | null> {
  const { data, error } = await supabase.rpc('my_mosque_permissions', {
    p_mosque: mosqueId,
  });
  if (error) throw error;
  const row = data?.[0];
  if (!row) return null;
  return {
    role: row.role as MosqueRole,
    permissions: (row.permissions ?? []) as MosquePermission[],
  };
}

export function can(
  perms: MyPermissions | null,
  permission: MosquePermission,
): boolean {
  return Boolean(perms?.permissions.includes(permission));
}

export type TeamMember =
  Database['public']['Functions']['list_mosque_team']['Returns'][number];

export async function listMosqueTeam(mosqueId: string): Promise<TeamMember[]> {
  const { data, error } = await supabase.rpc('list_mosque_team', {
    p_mosque: mosqueId,
  });
  if (error) throw error;
  return data ?? [];
}
