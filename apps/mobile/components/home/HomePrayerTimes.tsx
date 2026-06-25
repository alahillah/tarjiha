import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Card, Stack, Text } from '@tarjiha/ui';

import { PrayerHorizonHero } from '@/components/home/PrayerHorizonHero';
import { Skeleton } from '@/components/ui/Skeleton';
import { usePrayerSource } from '@/hooks/use-prayer-source';
import { type MyMosque } from '@/lib/mosques';

type Props = {
  /** Joined mosques (owned by the Home screen so it's fetched once). */
  mosques: MyMosque[];
  /** Currently selected primary mosque, or null. */
  primary: MyMosque | null;
  /** True once the first mosque fetch has resolved (stays true afterwards). */
  mosquesReady: boolean;
  /** Persist a new primary-mosque choice. */
  selectPrimary: (mosqueId: string | null) => Promise<void>;
  /** Bumped by pull-to-refresh to re-fetch iqamah rules + overrides. */
  refreshToken?: number;
};

/**
 * Home's prayer module — the contextual Horizon hero. Resolves the active source
 * (primary mosque, or device GPS for travel) via `usePrayerSource`, then renders
 * the smart "Now" hero. The full adhan/iqamah table + source switcher live one
 * tap away on the Prayer detail screen ("All times ›").
 */
export function HomePrayerTimes(props: Props) {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const router = useRouter();

  const source = usePrayerSource(props);

  // ----- Loading / permission states -----
  if (source.phase === 'loadingMosques') {
    // Don't flash the device-location card while we don't yet know whether
    // the user has a mosque; cached mosques usually resolve in <100ms.
    return <Skeleton width="100%" height={268} radius={theme.radii.xl} />;
  }
  if (source.phase === 'locating') {
    return (
      <Card>
        <Stack gap="xs">
          <Text variant="headingMd">{t('home.myPrayerTimes')}</Text>
          <Text variant="caption" color="textMuted">{t('home.locating')}</Text>
        </Stack>
      </Card>
    );
  }
  if (source.phase === 'denied' || source.phase === 'unavailable') {
    const message =
      source.phase === 'denied' ? t('home.locationDenied') : t('home.locationUnavailable');
    return (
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
  }
  if (source.phase === 'hidden' || !source.card) return null;

  const traveling = source.source.kind === 'device' && source.mosques.length > 0;

  return (
    <PrayerHorizonHero
      card={source.card}
      iqamahRules={source.source.kind === 'mosque' ? source.iqamahRules : undefined}
      overrides={source.source.kind === 'mosque' ? source.overrides : undefined}
      sourceLabel={source.sourceLabel}
      traveling={traveling}
      onAllTimes={() => router.push('/prayer')}
    />
  );
}
