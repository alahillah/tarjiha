import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Stack as NavStack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';

import { Card, Stack, Text } from '@tarjiha/ui';

import { PrayerSourceSwitcher } from '@/components/mosque/PrayerSourceSwitcher';
import { PrayerTimesCard } from '@/components/mosque/PrayerTimesCard';
import { QuickIqamahSheet } from '@/components/mosque/QuickIqamahSheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { useMyMosques } from '@/hooks/use-my-mosques';
import { usePrayerSource } from '@/hooks/use-prayer-source';

/**
 * Prayer detail — the progressive-disclosure home for the *full* adhan/iqamah
 * table (the existing `PrayerTimesCard`), the source switcher (mosque/device for
 * travel), the calculation-details modal (in the card) and quick iqamah editing
 * for admins. Reached from the Horizon hero's "All times ›".
 */
export default function PrayerScreen() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();

  const { mosques, primary, isLoading, selectPrimary, refresh } = useMyMosques();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);

  // Latch ready so focus refetches never flash loading over real content.
  const [mosquesReady, setMosquesReady] = useState(false);
  useEffect(() => {
    if (!isLoading) setMosquesReady(true);
  }, [isLoading]);

  const source = usePrayerSource({ mosques, primary, mosquesReady, selectPrimary, refreshToken });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
      setRefreshToken((n) => n + 1);
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  let body: React.ReactNode;
  if (source.phase === 'loadingMosques' || source.phase === 'locating') {
    body = (
      <Card>
        <Stack gap="md">
          <Skeleton width="45%" height={18} />
          <Skeleton width="100%" height={52} radius={12} />
          <Skeleton width="100%" height={160} radius={12} />
        </Stack>
      </Card>
    );
  } else if (source.phase === 'denied' || source.phase === 'unavailable') {
    const message =
      source.phase === 'denied' ? t('home.locationDenied') : t('home.locationUnavailable');
    body = (
      <Pressable onPress={source.retryLocation} accessibilityRole="button">
        <Card>
          <Stack gap="xs">
            <Text variant="headingMd">{t('home.myPrayerTimes')}</Text>
            <Text variant="caption" color="textMuted">{message}</Text>
            <View style={{ height: 4 }} />
            <Text variant="body" style={{ color: theme.colors.brand }}>
              {t('home.locationDeniedAction')}
            </Text>
          </Stack>
        </Card>
      </Pressable>
    );
  } else if (source.phase === 'ready' && source.card) {
    const { card } = source;
    body = (
      <>
        <PrayerTimesCard
          lat={card.lat}
          lng={card.lng}
          timezone={card.timezone}
          calcMethod={card.calcMethod}
          asrSchool={card.asrSchool}
          iqamahRules={source.source.kind === 'mosque' ? source.iqamahRules : undefined}
          overrides={source.source.kind === 'mosque' ? source.overrides : undefined}
          onIqamahPress={
            source.source.kind === 'mosque' && source.canQuickEditIqamah
              ? (p) => source.setQuickEditPrayer(p)
              : undefined
          }
        />
        {card.sourceMosqueId && source.canQuickEditIqamah ? (
          <QuickIqamahSheet
            mosqueId={card.sourceMosqueId}
            prayer={source.quickEditPrayer}
            rules={source.iqamahRules}
            onClose={() => source.setQuickEditPrayer(null)}
            onSaved={source.applySavedRule}
          />
        ) : null}
      </>
    );
  } else {
    body = null;
  }

  return (
    <>
      <NavStack.Screen
        options={{ title: t('prayer.title', { defaultValue: 'Prayer times' }) }}
      />
      <ScrollView
        style={{ flex: 1, backgroundColor: theme.colors.background }}
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 32,
          gap: 16,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={theme.colors.brand}
            colors={[theme.colors.brand]}
          />
        }
      >
        <PrayerSourceSwitcher controller={source} variant="full" />
        {body}
      </ScrollView>
    </>
  );
}
