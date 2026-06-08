import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import type { Database } from '@tarjiha/supabase';

type MosqueInsert = Database['public']['Tables']['mosques']['Insert'];
type CalcMethod = Database['public']['Enums']['calc_method'];
type AsrSchool = Database['public']['Enums']['asr_school'];

export type CreateMosqueInput = {
  nameEn: string;
  nameAr?: string;
  nameUr?: string;
  descriptionEn?: string;
  descriptionAr?: string;
  descriptionUr?: string;
  address?: string;
  city?: string;
  countryCode?: string;
  lat: number;
  lng: number;
  timezone: string;
  calcMethod: CalcMethod;
  asrSchool: AsrSchool;
  contactEmail?: string;
  contactPhone?: string;
  websiteUrl?: string;
};

function buildNameJson(input: CreateMosqueInput) {
  const name: Record<string, string> = { en: input.nameEn };
  if (input.nameAr?.trim()) name.ar = input.nameAr.trim();
  if (input.nameUr?.trim()) name.ur = input.nameUr.trim();
  return name;
}

function buildDescriptionJson(input: CreateMosqueInput) {
  const desc: Record<string, string> = {};
  if (input.descriptionEn?.trim()) desc.en = input.descriptionEn.trim();
  if (input.descriptionAr?.trim()) desc.ar = input.descriptionAr.trim();
  if (input.descriptionUr?.trim()) desc.ur = input.descriptionUr.trim();
  return Object.keys(desc).length === 0 ? null : desc;
}

export async function createMosque(
  input: CreateMosqueInput,
  userId: string
): Promise<{ id: string }> {
  // PostGIS geography column accepts EWKT 'SRID=4326;POINT(lng lat)' over PostgREST.
  const locationEwkt = `SRID=4326;POINT(${input.lng} ${input.lat})`;

  const row: MosqueInsert = {
    name: buildNameJson(input),
    description: buildDescriptionJson(input),
    address: input.address?.trim() || null,
    city: input.city?.trim() || null,
    country_code: input.countryCode?.trim().toUpperCase() || null,
    location: locationEwkt as unknown as MosqueInsert['location'],
    timezone: input.timezone,
    calc_method: input.calcMethod,
    asr_school: input.asrSchool,
    status: 'active',
    contact_email: input.contactEmail?.trim() || null,
    contact_phone: input.contactPhone?.trim() || null,
    website_url: input.websiteUrl?.trim() || null,
    created_by: userId,
  };

  const { data, error } = await supabase
    .from('mosques')
    .insert(row)
    .select('id')
    .single();

  if (error) throw error;
  return { id: data.id };
}

export type LocalPhoto = { uri: string; mimeType?: string | null; fileName?: string | null };

/**
 * Uploads a single image to the mosque-photos bucket under
 * `<uid>/<mosque_id>/<timestamp>-<n>.<ext>` and inserts a row in mosque_photos.
 */
export async function uploadMosquePhoto(
  photo: LocalPhoto,
  index: number,
  ctx: { userId: string; mosqueId: string }
): Promise<{ id: string; storagePath: string }> {
  const mime = photo.mimeType ?? 'image/jpeg';
  const ext =
    photo.fileName?.split('.').pop()?.toLowerCase() ??
    (mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg');
  const storagePath = `${ctx.userId}/${ctx.mosqueId}/${Date.now()}-${index}.${ext}`;

  const body =
    Platform.OS === 'web'
      ? await (await fetch(photo.uri)).blob()
      : await readFileAsArrayBuffer(photo.uri);

  const { error: uploadErr } = await supabase.storage
    .from('mosque-photos')
    .upload(storagePath, body as Blob | ArrayBuffer, {
      contentType: mime,
      upsert: false,
    });
  if (uploadErr) throw uploadErr;

  const { data, error: insertErr } = await supabase
    .from('mosque_photos')
    .insert({
      mosque_id: ctx.mosqueId,
      storage_path: storagePath,
      sort_order: index,
      uploaded_by: ctx.userId,
    })
    .select('id')
    .single();
  if (insertErr) throw insertErr;

  return { id: data.id, storagePath };
}

async function readFileAsArrayBuffer(uri: string): Promise<ArrayBuffer> {
  const file = new File(uri);
  return await file.arrayBuffer();
}

export type NearbyMosque =
  Database['public']['Functions']['nearby_mosques']['Returns'][number];

export async function fetchNearbyMosques(opts: {
  lat: number;
  lng: number;
  radiusM?: number;
  limit?: number;
}): Promise<NearbyMosque[]> {
  const { data, error } = await supabase.rpc('nearby_mosques', {
    p_lat: opts.lat,
    p_lng: opts.lng,
    p_radius_m: opts.radiusM ?? 10_000,
    p_limit: opts.limit ?? 50,
  });
  if (error) throw error;
  return data ?? [];
}

export function pickLocalizedName(
  name: NearbyMosque['name'],
  locale: string
): string {
  if (!name || typeof name !== 'object' || Array.isArray(name)) return '';
  const dict = name as Record<string, string>;
  return dict[locale] ?? dict.en ?? dict.ar ?? dict.ur ?? Object.values(dict)[0] ?? '';
}

export function getPhotoPublicUrl(storagePath: string | null | undefined): string | null {
  if (!storagePath) return null;
  const { data } = supabase.storage.from('mosque-photos').getPublicUrl(storagePath);
  return data.publicUrl ?? null;
}

export async function setPrimaryPhoto(mosqueId: string, photoId: string): Promise<void> {
  const { error } = await supabase
    .from('mosques')
    .update({ primary_photo_id: photoId })
    .eq('id', mosqueId);
  if (error) throw error;
}

// ============================================================================
// Membership (join / leave / per-mosque notification preferences)
// ============================================================================

export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'jumuah';
export const PRAYER_KEYS: readonly PrayerKey[] = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
  'jumuah',
] as const;

export type NotifPrefs = {
  adhan?: boolean;
  iqamah?: boolean;
  /** Sunrise (Shurūq) reminder. Undefined inherits the profile-level default. */
  sunrise?: boolean;
  perPrayer?: Partial<Record<PrayerKey, boolean>>;
  sound?: 'adhan' | 'beep' | 'silent';
};

export type Membership = {
  mosque_id: string;
  user_id: string;
  joined_at: string;
  notif_prefs: NotifPrefs;
};

export async function getMembership(
  mosqueId: string,
  userId: string
): Promise<Membership | null> {
  const { data, error } = await supabase
    .from('mosque_members')
    .select('*')
    .eq('mosque_id', mosqueId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data ? (data as unknown as Membership) : null;
}

export async function joinMosque(mosqueId: string, userId: string): Promise<Membership> {
  const { data, error } = await supabase
    .from('mosque_members')
    .insert({ mosque_id: mosqueId, user_id: userId })
    .select('*')
    .single();
  if (error) throw error;
  return data as unknown as Membership;
}

export async function leaveMosque(mosqueId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('mosque_members')
    .delete()
    .eq('mosque_id', mosqueId)
    .eq('user_id', userId);
  if (error) throw error;
}

export type MyMosque = {
  id: string;
  name: Database['public']['Tables']['mosques']['Row']['name'];
  city: string | null;
  countryCode: string | null;
  lat: number;
  lng: number;
  timezone: string;
  calcMethod: CalcMethod;
  asrSchool: AsrSchool;
  joinedAt: string;
};

const MY_MOSQUES_CACHE_KEY = 'tarjiha:myMosques:v1';

export async function readCachedMyMosques(): Promise<MyMosque[] | null> {
  try {
    const raw = await AsyncStorage.getItem(MY_MOSQUES_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as MyMosque[];
  } catch {
    return null;
  }
}

/**
 * Returns mosques the user has joined, newest first. Used by Home to
 * pick which mosque's adhan/iqamah to display. Uses RPC `my_mosques()`
 * which extracts PostGIS lat/lng for client consumption.
 *
 * Caches the result in AsyncStorage so the home page can render the user's
 * mosques while offline. On network failure, falls back to the cached list.
 */
export async function listMyMosques(_userId: string): Promise<MyMosque[]> {
  try {
    const { data, error } = await supabase.rpc('my_mosques');
    if (error) throw error;
    const list: MyMosque[] = (data ?? []).map((m) => ({
      id: m.id,
      name: m.name as MyMosque['name'],
      city: m.city,
      countryCode: m.country_code,
      lat: m.lat,
      lng: m.lng,
      timezone: m.timezone,
      calcMethod: m.calc_method,
      asrSchool: m.asr_school,
      joinedAt: m.joined_at,
    }));
    AsyncStorage.setItem(MY_MOSQUES_CACHE_KEY, JSON.stringify(list)).catch(() => {});
    return list;
  } catch (error) {
    const cached = await readCachedMyMosques();
    if (cached) return cached;
    console.warn('[Tarjiha] listMyMosques failed:', error instanceof Error ? error.message : error);
    throw error;
  }
}

export async function setPrimaryMosque(
  userId: string,
  mosqueId: string | null,
): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ primary_mosque_id: mosqueId })
    .eq('id', userId);
  if (error) throw error;
}

export async function updateMemberNotifPrefs(
  mosqueId: string,
  userId: string,
  prefs: NotifPrefs
): Promise<void> {
  const { error } = await supabase
    .from('mosque_members')
    .update({ notif_prefs: prefs as unknown as Database['public']['Tables']['mosque_members']['Update']['notif_prefs'] })
    .eq('mosque_id', mosqueId)
    .eq('user_id', userId);
  if (error) throw error;
}

// ============================================================================
// Flags (community reports)
// ============================================================================

export type FlagReason =
  | 'duplicate'
  | 'incorrect_info'
  | 'inappropriate'
  | 'closed_permanently'
  | 'other';

export const FLAG_REASONS: readonly FlagReason[] = [
  'duplicate',
  'incorrect_info',
  'inappropriate',
  'closed_permanently',
  'other',
] as const;

export async function reportMosque(input: {
  mosqueId: string;
  reporterId: string;
  reason: FlagReason;
  details?: string;
}): Promise<{ id: string }> {
  const { data, error } = await supabase
    .from('flags')
    .insert({
      mosque_id: input.mosqueId,
      reporter_id: input.reporterId,
      reason: input.reason,
      details: input.details?.trim() || null,
    })
    .select('id')
    .single();
  if (error) throw error;
  return { id: data.id };
}
