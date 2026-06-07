import { supabase } from './supabase';
import type { Database } from '@tarjiha/supabase';

// Hand-written view types for the staff queues. The generated row types expose
// the jsonb columns (mosque_name / specialization) as `Json`, which is awkward
// to pass to pickLocalizedName / pickI18n, so we narrow them here.
export interface PendingClaim {
  id: string;
  mosque_id: string;
  mosque_name: Record<string, string> | null;
  mosque_city: string | null;
  mosque_country: string | null;
  claimant_id: string;
  claimant_email: string | null;
  claimant_name: string | null;
  method: string;
  evidence_paths: string[];
  contact_phone: string | null;
  notes: string | null;
  created_at: string;
}
export type OpenFlag = Database['public']['Functions']['staff_list_open_flags']['Returns'][number];
export type AuditEntry = Database['public']['Functions']['staff_list_audit']['Returns'][number];

export interface PendingSheikh {
  user_id: string;
  display_name: string;
  specialization: { en?: string; ar?: string; ur?: string } | null;
  bio: string | null;
  credentials: string | null;
  country: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  evidence_paths: string[];
  account_email: string | null;
  created_at: string;
}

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
  const { data, error } = await supabase.rpc('staff_list_pending_claims', {
    p_limit: limit,
  });
  if (error) throw error;
  return (data ?? []) as unknown as PendingClaim[];
}

export async function decideClaim(
  claimId: string,
  approve: boolean,
  notes?: string,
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

export async function resolveFlag(flagId: string, archive: boolean, notes?: string): Promise<void> {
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
  expiresIn = 600,
): Promise<{ url: string | null; error: Error | null }> {
  const { data, error } = await supabase.storage
    .from('claim-evidence')
    .createSignedUrl(storagePath, expiresIn);
  if (error) return { url: null, error };
  return { url: data?.signedUrl ?? null, error: null };
}

// ---------------------------------------------------------------------------
// Sheikh applications
// ---------------------------------------------------------------------------

export async function listPendingSheikhs(limit = 50): Promise<PendingSheikh[]> {
  const { data, error } = await supabase.rpc('staff_list_pending_sheikhs', {
    p_limit: limit,
  });
  if (error) throw error;
  return (data ?? []) as unknown as PendingSheikh[];
}

export async function verifySheikh(
  userId: string,
  approve: boolean,
  notes?: string,
): Promise<void> {
  const { error } = await supabase.rpc('staff_verify_sheikh', {
    p_user_id: userId,
    p_approve: approve,
    p_notes: (notes ?? '') as string,
  });
  if (error) throw error;
}

export async function getSheikhEvidenceSignedUrl(
  storagePath: string,
  expiresIn = 600,
): Promise<{ url: string | null; error: Error | null }> {
  const { data, error } = await supabase.storage
    .from('sheikh-evidence')
    .createSignedUrl(storagePath, expiresIn);
  if (error) return { url: null, error };
  return { url: data?.signedUrl ?? null, error: null };
}
