import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, ScrollView, View } from 'react-native';
import { Link, Stack as NavStack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';
import type { AsrSchool, CalcMethod, IqamahRule, PrayerOverride } from '@tarjiha/core';

import { useRequireAuth } from '@/hooks/use-require-auth';
import { supabase } from '@/lib/supabase';
import { pickLocalizedName } from '@/lib/mosques';
import { fetchIqamahRules, isMosqueAdmin } from '@/lib/iqamah';
import { fetchPrayerOverrides } from '@/lib/prayer-overrides';
import { MembershipCard } from '@/components/mosque/MembershipCard';
import { PrayerTimesCard } from '@/components/mosque/PrayerTimesCard';
import type { Database } from '@tarjiha/supabase';

type MosqueDetail = Database['public']['Functions']['get_mosque_detail']['Returns'][number];

function isValidHexColor(value: string | null | undefined): value is string {
  return typeof value === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

export default function MosqueDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { i18n, t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const router = useRouter();
  const { requireAuth } = useRequireAuth();

  const [mosque, setMosque] = useState<MosqueDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [iqamahRules, setIqamahRules] = useState<IqamahRule[]>([]);
  const [overrides, setOverrides] = useState<PrayerOverride[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      const { data, error: err } = await supabase
        .rpc('get_mosque_detail', { p_id: id })
        .maybeSingle();
      if (cancelled) return;
      if (err) {
        setError(err.message);
        setLoading(false);
        return;
      }
      setMosque(data);
      setLoading(false);
      try {
        const rules = await fetchIqamahRules(id);
        if (!cancelled) setIqamahRules(rules);
      } catch {
        /* iqamah rules are optional for display */
      }
      try {
        const today = new Date().toISOString().slice(0, 10);
        const ovs = await fetchPrayerOverrides(id, today);
        if (!cancelled) setOverrides(ovs);
      } catch {
        /* overrides are optional */
      }
      const { data: auth } = await supabase.auth.getUser();
      if (auth.user) {
        try {
          const admin = await isMosqueAdmin(id, auth.user.id);
          if (!cancelled) setIsAdmin(admin);
        } catch (e) {
          console.warn('[mosque] isMosqueAdmin failed', e);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const refreshAdmin = useCallback(async () => {
    if (!id) return;
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        setIsAdmin(false);
        return;
      }
      const admin = await isMosqueAdmin(id, auth.user.id);
      setIsAdmin(admin);
    } catch (e) {
      console.warn('[mosque] refreshAdmin failed', e);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      refreshAdmin();
    }, [refreshAdmin]),
  );

  const title = mosque ? pickLocalizedName(mosque.name, i18n.language) : '';
  const accent = isValidHexColor(mosque?.accent_color) ? mosque!.accent_color.trim() : null;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title, headerShown: true }} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : error ? (
          <Text variant="bodyMuted" color="danger">
            {error}
          </Text>
        ) : !mosque ? (
          <Text variant="bodyMuted">{t('home.notFound')}</Text>
        ) : (
          <Stack gap="md">
            {mosque.banner_url ? (
              <Image source={{ uri: mosque.banner_url }}
                style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: theme.radii.md }} />
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
              {mosque.logo_url ? (
                <Image source={{ uri: mosque.logo_url }}
                  style={{ width: 56, height: 56, borderRadius: theme.radii.md }} />
              ) : null}
              <Text variant="displayMd" style={{ flex: 1, ...(accent ? { color: accent } : null) }}>{title}</Text>
            </View>
            <Card>
              <Stack gap="sm">
                {mosque.address ? <Text>{mosque.address}</Text> : null}
                {(mosque.city || mosque.country_code) ? (
                  <Text variant="bodyMuted">
                    {[mosque.city, mosque.country_code].filter(Boolean).join(' · ')}
                  </Text>
                ) : null}
                <Text variant="bodyMuted">
                  {t(`times.calcMethods.${mosque.calc_method}`, { defaultValue: mosque.calc_method })}
                  {' · '}
                  {t('times.prayers.asr')}: {t(`times.asrSchools.${mosque.asr_school}`, { defaultValue: mosque.asr_school })}
                  {' · '}
                  {mosque.timezone}
                </Text>
              </Stack>
            </Card>
            {mosque.website_url ? (
              <Text
                variant="bodyMuted"
                accessibilityRole="link"
                style={{ color: theme.colors.brand }}
                onPress={() => {
                  const url = /^https?:\/\//i.test(mosque.website_url!)
                    ? mosque.website_url!
                    : `https://${mosque.website_url}`;
                  void Linking.openURL(url);
                }}
              >
                {mosque.website_url}
              </Text>
            ) : null}
            {mosque.contact_email ? (
              <Text
                variant="bodyMuted"
                accessibilityRole="link"
                style={{ color: theme.colors.brand }}
                onPress={() => void Linking.openURL(`mailto:${mosque.contact_email}`)}
              >
                {mosque.contact_email}
              </Text>
            ) : null}
            {mosque.contact_phone ? (
              <Text
                variant="bodyMuted"
                accessibilityRole="link"
                style={{ color: theme.colors.brand }}
                onPress={() => void Linking.openURL(`tel:${mosque.contact_phone}`)}
              >
                {mosque.contact_phone}
              </Text>
            ) : null}
            {mosque.lat != null && mosque.lng != null && mosque.timezone ? (
              <PrayerTimesCard
                lat={mosque.lat}
                lng={mosque.lng}
                timezone={mosque.timezone}
                calcMethod={mosque.calc_method as CalcMethod}
                asrSchool={mosque.asr_school as AsrSchool}
                fajrAngle={mosque.fajr_angle != null ? Number(mosque.fajr_angle) : null}
                ishaAngle={mosque.isha_angle != null ? Number(mosque.isha_angle) : null}
                iqamahRules={iqamahRules}
                overrides={overrides}
              />
            ) : null}
            {isAdmin ? (
              <Link
                href={{ pathname: '/mosque/[id]/admin', params: { id: mosque.id } }}
                asChild
              >
                <Button label={t('admin.open')} />
              </Link>
            ) : null}
            <MembershipCard mosqueId={mosque.id} />
            {!isAdmin && mosque.claim_status !== 'verified' ? (
              <Button
                label={t('claim.openClaim')}
                variant="secondary"
                onPress={() =>
                  requireAuth('claimMosque', () =>
                    router.push({ pathname: '/mosque/[id]/claim', params: { id: mosque.id } }),
                  )
                }
              />
            ) : null}
            <Link
              href={{ pathname: '/mosque/[id]/events', params: { id: mosque.id } }}
              asChild
            >
              <Button label={t('events.open')} variant="secondary" />
            </Link>
            <Link
              href={{ pathname: '/mosque/[id]/announcements', params: { id: mosque.id } }}
              asChild
            >
              <Button label={t('announcements.title')} variant="secondary" />
            </Link>
            <Button
              label={t('flag.report')}
              variant="ghost"
              onPress={() =>
                requireAuth('flagMosque', () =>
                  router.push({ pathname: '/mosque/flag', params: { mosqueId: mosque.id } }),
                )
              }
            />
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}
