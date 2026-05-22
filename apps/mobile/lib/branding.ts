import { Platform } from 'react-native';
import { supabase } from './supabase';

export type BrandingKind = 'logo' | 'banner';

const BUCKETS: Record<BrandingKind, 'mosque-logos' | 'mosque-banners'> = {
  logo: 'mosque-logos',
  banner: 'mosque-banners',
};

export async function uploadBrandingAsset(opts: {
  kind: BrandingKind;
  userId: string;
  mosqueId: string;
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
}): Promise<string> {
  const bucket = BUCKETS[opts.kind];
  const mime = opts.mimeType ?? 'image/jpeg';
  const ext =
    opts.fileName?.split('.').pop()?.toLowerCase() ??
    (mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg');
  const storagePath = `${opts.userId}/${opts.mosqueId}/${opts.kind}-${Date.now()}.${ext}`;

  const body =
    Platform.OS === 'web'
      ? await (await fetch(opts.uri)).blob()
      : await (await fetch(opts.uri)).arrayBuffer();

  const { error } = await supabase.storage
    .from(bucket)
    .upload(storagePath, body as Blob | ArrayBuffer, {
      contentType: mime,
      upsert: true,
    });
  if (error) throw error;

  const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
  return data.publicUrl;
}

export async function updateMosqueBranding(input: {
  mosqueId: string;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  accentColor?: string | null;
  clearLogo?: boolean;
  clearBanner?: boolean;
  clearAccent?: boolean;
}) {
  const { error } = await supabase.rpc('update_mosque_branding', {
    p_mosque: input.mosqueId,
    p_logo_url: input.logoUrl ?? null,
    p_banner_url: input.bannerUrl ?? null,
    p_accent_color: input.accentColor ?? null,
    p_clear_logo: Boolean(input.clearLogo),
    p_clear_banner: Boolean(input.clearBanner),
    p_clear_accent: Boolean(input.clearAccent),
  } as never);
  if (error) throw error;
}
