import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Stack as NavStack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import * as ImagePicker from 'expo-image-picker';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import { supabase } from '@/lib/supabase';
import { can, getMyMosquePermissions, type MyPermissions } from '@/lib/permissions';
import { updateMosqueBranding, uploadBrandingAsset, type BrandingKind } from '@/lib/branding';
import { compressImage, IMAGE_PRESETS } from '@/lib/media-compress';
import { ProGate } from '@/components/pro-gate';

const PRESET_COLORS = ['#0F766E', '#15803D', '#1D4ED8', '#7C3AED', '#B45309', '#BE123C'];
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export default function BrandingScreen() {
  const { id: mosqueId } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();

  const [loading, setLoading] = useState(true);
  const [perms, setPerms] = useState<MyPermissions | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [accent, setAccent] = useState<string>('');
  const [busy, setBusy] = useState<BrandingKind | 'accent' | null>(null);

  const refresh = useCallback(async () => {
    if (!mosqueId) return;
    const [{ data: auth }, p, { data: m, error }] = await Promise.all([
      supabase.auth.getUser(),
      getMyMosquePermissions(mosqueId),
      supabase.from('mosques').select('logo_url, banner_url, accent_color').eq('id', mosqueId).single(),
    ]);
    if (error) throw error;
    setUserId(auth.user?.id ?? null);
    setPerms(p);
    setLogoUrl(m?.logo_url ?? null);
    setBannerUrl(m?.banner_url ?? null);
    setAccent(m?.accent_color ?? '');
  }, [mosqueId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try { await refresh(); }
      catch (e) { if (!cancelled) Alert.alert(String((e as Error)?.message ?? e)); }
      finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [refresh]);

  const canEdit = can(perms, 'branding.edit');

  const pickAndUpload = async (kind: BrandingKind) => {
    if (!userId || !mosqueId) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t('branding.permissionDenied'));
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
      aspect: kind === 'logo' ? [1, 1] : [16, 9],
      allowsEditing: true,
    });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    setBusy(kind);
    try {
      const img = await compressImage(asset.uri, {
        ...(kind === 'logo' ? IMAGE_PRESETS.logo : IMAGE_PRESETS.banner),
        width: asset.width ?? undefined,
        height: asset.height ?? undefined,
      });
      // Compressed output is always JPEG; drop the original filename so the
      // stored extension matches the bytes (image/jpeg → .jpg).
      const url = await uploadBrandingAsset({
        kind, userId, mosqueId,
        uri: img.uri, mimeType: img.mime, fileName: null,
      });
      await updateMosqueBranding({
        mosqueId,
        ...(kind === 'logo' ? { logoUrl: url } : { bannerUrl: url }),
      });
      if (kind === 'logo') setLogoUrl(url); else setBannerUrl(url);
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setBusy(null);
    }
  };

  const clearAsset = async (kind: BrandingKind) => {
    if (!mosqueId) return;
    setBusy(kind);
    try {
      await updateMosqueBranding({
        mosqueId,
        ...(kind === 'logo' ? { clearLogo: true } : { clearBanner: true }),
      });
      if (kind === 'logo') setLogoUrl(null); else setBannerUrl(null);
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setBusy(null);
    }
  };

  const saveAccent = async () => {
    if (!mosqueId) return;
    const trimmed = accent.trim();
    if (trimmed && !HEX_RE.test(trimmed)) {
      Alert.alert(t('branding.invalidHex'));
      return;
    }
    setBusy('accent');
    try {
      await updateMosqueBranding({
        mosqueId,
        ...(trimmed ? { accentColor: trimmed } : { clearAccent: true }),
      });
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('branding.title'), headerShown: true }} />
      <ProGate mosqueId={mosqueId} feature="branding">
      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : !canEdit ? (
          <Text variant="bodyMuted">{t('branding.forbidden')}</Text>
        ) : (
          <Stack gap="lg">
            <Card>
              <Stack gap="sm">
                <Text variant="headingSm">{t('branding.banner')}</Text>
                <Text variant="caption">{t('branding.bannerHint')}</Text>
                {bannerUrl ? (
                  <Image source={{ uri: bannerUrl }}
                    style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: theme.radii.md }} />
                ) : (
                  <View style={placeholder(theme, 16 / 9)}>
                    <Text variant="caption">{t('branding.noBanner')}</Text>
                  </View>
                )}
                <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                  <Button label={busy === 'banner' ? '…' : t('branding.upload')}
                    onPress={() => pickAndUpload('banner')} disabled={busy !== null} />
                  {bannerUrl ? (
                    <Button label={t('branding.remove')} variant="ghost"
                      onPress={() => clearAsset('banner')} disabled={busy !== null} />
                  ) : null}
                </View>
              </Stack>
            </Card>

            <Card>
              <Stack gap="sm">
                <Text variant="headingSm">{t('branding.logo')}</Text>
                <Text variant="caption">{t('branding.logoHint')}</Text>
                {logoUrl ? (
                  <Image source={{ uri: logoUrl }}
                    style={{ width: 96, height: 96, borderRadius: theme.radii.md }} />
                ) : (
                  <View style={[placeholder(theme, 1), { width: 96, height: 96 }]}>
                    <Text variant="caption">{t('branding.noLogo')}</Text>
                  </View>
                )}
                <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                  <Button label={busy === 'logo' ? '…' : t('branding.upload')}
                    onPress={() => pickAndUpload('logo')} disabled={busy !== null} />
                  {logoUrl ? (
                    <Button label={t('branding.remove')} variant="ghost"
                      onPress={() => clearAsset('logo')} disabled={busy !== null} />
                  ) : null}
                </View>
              </Stack>
            </Card>

            <Card>
              <Stack gap="sm">
                <Text variant="headingSm">{t('branding.accent')}</Text>
                <Text variant="caption">{t('branding.accentHint')}</Text>
                <View style={{ flexDirection: 'row', gap: theme.spacing.sm, flexWrap: 'wrap' }}>
                  {PRESET_COLORS.map((c) => (
                    <Pressable key={c} onPress={() => setAccent(c)}
                      style={{
                        width: 36, height: 36, borderRadius: theme.radii.md,
                        backgroundColor: c, borderWidth: accent === c ? 3 : 1,
                        borderColor: accent === c ? theme.colors.text : theme.colors.border,
                      }} />
                  ))}
                </View>
                <TextInput value={accent} onChangeText={setAccent}
                  placeholder="#0F766E" autoCapitalize="none"
                  placeholderTextColor={theme.colors.textMuted}
                  style={{
                    borderWidth: 1, borderColor: theme.colors.border,
                    borderRadius: theme.radii.md, paddingHorizontal: theme.spacing.md,
                    paddingVertical: theme.spacing.sm, color: theme.colors.text,
                    backgroundColor: theme.colors.surface,
                  }} />
                <Button label={busy === 'accent' ? '…' : t('branding.save')}
                  onPress={saveAccent} disabled={busy !== null} />
              </Stack>
            </Card>
          </Stack>
        )}
      </ScrollView>
      </ProGate>
    </View>
  );
}

function placeholder(theme: ReturnType<typeof useUnistyles>['theme'], aspect: number) {
  return {
    width: '100%' as const,
    aspectRatio: aspect,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
}
