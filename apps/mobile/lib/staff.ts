import { supabase } from './supabase';
import type { Database } from '@tarjiha/supabase';

export type PendingClaim =
  Database['public']['Functions']['staff_list_pending_claims']['Returns'][number];
export type OpenFlag =
  Database['public']['Functions']['staff_list_open_flags']['Returns'][number];
export type AuditEntry =
  Database['public']['Functions']['staff_list_audit']['Returns'][number];

export async function isStaff(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('profiles')
    .select('is_staff')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data?.is_staff);
}

export async function listPendingClaims(limit = 50): Promise<PendingClaim[]> {
  const { data, error } = await supabase.rpc('staff_list_pending_claims', { p_limit: limit });
  if (error) throw error;
  return data ?? [];
}

export async function decideClaim(
  claimId: string,
  approve: boolean,
  notes?: string
): Promise<void> {
  const { error } = await supabase.rpc('staff_decide_claim', {
    p_claim_id: claimId,
    p_approve: approve,
    p_notes: (notes ?? '') as string,
  });
  if (error) throw error;
}

export async function listOpenFlags(limit = 50): Promise<OpenFlag[]> {
  const { data, error } = await supabase.rpc('staff_list_open_flags', { p_limit: limit });
  if (error) throw error;
  return data ?? [];
}

export async function resolveFlag(
  flagId: string,
  archive: boolean,
  notes?: string
): Promise<void> {
  const { error } = await supabase.rpc('staff_resolve_flag', {
    p_flag_id: flagId,
    p_archive: archive,
    p_notes: (notes ?? '') as string,
  });
  if (error) throw error;
}

export async function listAuditEntries(limit = 100): Promise<AuditEntry[]> {
  const { data, error } = await supabase.rpc('staff_list_audit', { p_limit: limit });
  if (error) throw error;
  return data ?? [];
}

export async function getClaimEvidenceSignedUrl(
  storagePath: string,
  expiresIn = 600
): Promise<{ url: string | null; error: Error | null }> {
  const { data, error } = await supabase.storage
    .from('claim-evidence')
    .createSignedUrl(storagePath, expiresIn);
  if (error) return { url: null, error };
  return { url: data?.signedUrl ?? null, error: null };
}
