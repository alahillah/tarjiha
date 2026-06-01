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
  | 'insights.read'
  | 'questions.answer'
  | 'questions.triage'
  | 'questions.publish'
  | 'questions.moderate';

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

export type MosqueInvite =
  Database['public']['Functions']['list_mosque_invites']['Returns'][number];
export type MyInvite =
  Database['public']['Functions']['list_my_team_invites']['Returns'][number];

export async function listMosqueInvites(mosqueId: string): Promise<MosqueInvite[]> {
  const { data, error } = await supabase.rpc('list_mosque_invites', {
    p_mosque: mosqueId,
  });
  if (error) throw error;
  return data ?? [];
}

export async function listMyTeamInvites(): Promise<MyInvite[]> {
  const { data, error } = await supabase.rpc('list_my_team_invites');
  if (error) throw error;
  return data ?? [];
}

export async function inviteTeamMember(
  mosqueId: string,
  email: string,
  role: MosqueRole,
): Promise<void> {
  const { error } = await supabase.rpc('invite_team_member', {
    p_mosque: mosqueId,
    p_email: email,
    p_role: role,
  });
  if (error) throw error;
}

export async function revokeTeamInvite(inviteId: string): Promise<void> {
  const { error } = await supabase.rpc('revoke_team_invite', { p_invite: inviteId });
  if (error) throw error;
}

export async function acceptTeamInvite(inviteId: string): Promise<void> {
  const { error } = await supabase.rpc('accept_team_invite', { p_invite: inviteId });
  if (error) throw error;
}

export async function declineTeamInvite(inviteId: string): Promise<void> {
  const { error } = await supabase.rpc('decline_team_invite', { p_invite: inviteId });
  if (error) throw error;
}

export async function updateTeamRole(
  mosqueId: string,
  userId: string,
  role: MosqueRole,
): Promise<void> {
  const { error } = await supabase.rpc('update_team_role', {
    p_mosque: mosqueId,
    p_user: userId,
    p_role: role,
  });
  if (error) throw error;
}

export async function removeTeamMember(
  mosqueId: string,
  userId: string,
): Promise<void> {
  const { error } = await supabase.rpc('remove_team_member', {
    p_mosque: mosqueId,
    p_user: userId,
  });
  if (error) throw error;
}
