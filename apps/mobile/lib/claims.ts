import * as Location from 'expo-location';

import { supabase } from './supabase';
import type { Database } from '@tarjiha/supabase';

export type ClaimMethod = Database['public']['Enums']['claim_method'];
export type ClaimStatus = Database['public']['Enums']['claim_status'];
type ClaimRow = Database['public']['Tables']['mosque_claims']['Row'];

export async function getMyClaimForMosque(
  mosqueId: string,
  userId: string
): Promise<ClaimRow | null> {
  const { data, error } = await supabase
    .from('mosque_claims')
    .select('*')
    .eq('mosque_id', mosqueId)
    .eq('claimant_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function submitClaimWithCode(
  mosqueId: string,
  code: string,
  radiusM = 300
): Promise<string> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('location_permission_required');
  }
  const pos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
  });

  const { data, error } = await supabase.rpc('submit_claim_with_code', {
    p_mosque_id: mosqueId,
    p_code: code.trim().toUpperCase(),
    p_user_lat: pos.coords.latitude,
    p_user_lng: pos.coords.longitude,
    p_radius_m: radiusM,
  });
  if (error) throw error;
  return data as string;
}

export async function submitClaimForReview(opts: {
  mosqueId: string;
  method: Exclude<ClaimMethod, 'on_site_code'>;
  contactPhone?: string | null;
  evidenceUrl?: string | null;
  notes?: string | null;
}): Promise<string> {
  const { data, error } = await supabase.rpc('submit_claim_for_review', {
    p_mosque_id: opts.mosqueId,
    p_method: opts.method,
    p_contact_phone: (opts.contactPhone ?? '') as string,
    p_evidence_url: (opts.evidenceUrl ?? '') as string,
    p_notes: (opts.notes ?? '') as string,
  });
  if (error) throw error;
  return data as string;
}

export async function uploadClaimEvidence(
  userId: string,
  mosqueId: string,
  body: Blob | ArrayBuffer,
  ext: string,
  contentType: string
): Promise<string> {
  const storagePath = `${userId}/${mosqueId}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from('claim-evidence')
    .upload(storagePath, body, { contentType, upsert: false });
  if (error) throw error;
  return storagePath;
}

export async function createClaimCode(
  mosqueId: string,
  code: string,
  ttlDays = 30
): Promise<string> {
  const { data, error } = await supabase.rpc('create_claim_code', {
    p_mosque_id: mosqueId,
    p_code: code.trim().toUpperCase(),
    p_ttl_days: ttlDays,
  });
  if (error) throw error;
  return data as string;
}

export function generateOnSiteCode(length = 8): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}
