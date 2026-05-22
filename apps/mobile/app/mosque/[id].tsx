import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { Link, Stack as NavStack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Card, Stack, Text } from '@tarjiha/ui';
import type { AsrSchool, CalcMethod } from '@tarjiha/core';

import { supabase } from '@/lib/supabase';
import { pickLocalizedName } from '@/lib/mosques';
import { MembershipCard } from '@/components/mosque/MembershipCard';
import { PrayerTimesCard } from '@/components/mosque/PrayerTimesCard';
import type { Database } from '@tarjiha/supabase';

type MosqueDetail = Database['public']['Functions']['get_mosque_detail']['Returns'][number];

export default function MosqueDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { i18n, t } = useTranslation('mosque');
  const { theme } = useUnistyles();

  const [mosque, setMosque] = useState<MosqueDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      const { data, error: err } = await supabase
        .rpc('get_mosque_detail', { p_id: id })
        .maybeSingle();
      if (cancelled) return;
      if (err) setError(err.message);
      else setMosque(data);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const title = mosque ? pickLocalizedName(mosque.name, i18n.language) : '';

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: title || 'Mosque', headerShown: true }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : error ? (
          <Text variant="bodyMuted" color="danger">
            {error}
          </Text>
        ) : !mosque ? (
          <Text variant="bodyMuted">Not found.</Text>
        ) : (
          <Stack gap="md">
            <Text variant="displayMd">{title}</Text>
            <Card>
              <Stack gap="sm">
                {mosque.address ? <Text>{mosque.address}</Text> : null}
                {(mosque.city || mosque.country_code) ? (
                  <Text variant="bodyMuted">
                    {[mosque.city, mosque.country_code].filter(Boolean).join(' · ')}
                  </Text>
                ) : null}
                <Text variant="bodyMuted">
                  {mosque.calc_method} · Asr: {mosque.asr_school} · {mosque.timezone}
                </Text>
              </Stack>
            </Card>
            {mosque.website_url ? (
              <Text variant="bodyMuted">{mosque.website_url}</Text>
            ) : null}
            {mosque.contact_email ? (
              <Text variant="bodyMuted">{mosque.contact_email}</Text>
            ) : null}
            {mosque.contact_phone ? (
              <Text variant="bodyMuted">{mosque.contact_phone}</Text>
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
              />
            ) : null}
            <MembershipCard mosqueId={mosque.id} />
            <Link
              href={{ pathname: '/mosque/flag', params: { mosqueId: mosque.id } }}
              asChild
            >
              <Button label={t('flag.report')} variant="ghost" />
            </Link>
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}
