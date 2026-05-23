import { Pressable, View } from 'react-native';
import * as Localization from 'expo-localization';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Card, Stack, Text } from '@tarjiha/ui';

import { useDeviceLocation } from '@/hooks/use-device-location';
import { useProfile } from '@/hooks/use-profile';
import { PrayerTimesCard } from '@/components/mosque/PrayerTimesCard';

/**
 * Shows today's prayer times for the user's current device location,
 * using their profile-preferred calc method / asr school. Works without
 * joining any mosque — this is the always-on baseline experience.
 */
export function HomePrayerTimes() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const { profile } = useProfile();
  const { location, status, refresh } = useDeviceLocation();

  if (status === 'requesting' && !location) {
    return (
      <Card>
        <Stack gap="xs">
          <Text variant="headingMd">{t('home.myPrayerTimes')}</Text>
          <Text variant="caption" color="textMuted">{t('home.locating')}</Text>
        </Stack>
      </Card>
    );
  }

  if (!location && (status === 'denied' || status === 'unavailable')) {
    const message = status === 'denied' ? t('home.locationDenied') : t('home.locationUnavailable');
    return (
      <Pressable onPress={() => void refresh()} accessibilityRole="button">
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

  if (!location) return null;

  // Profile defaults exist for any onboarded user; fall back defensively.
  const calcMethod = profile?.calc_method ?? 'muslim_world_league';
  const asrSchool = profile?.asr_school ?? 'standard';
  // Always use the *device's* current timezone for device-location prayer
  // times — profile.timezone reflects the user's home mosque, which may
  // differ when they travel. expo-localization is the canonical RN source.
  const deviceTimezone = Localization.getCalendars()[0]?.timeZone ?? null;
  const timezone = deviceTimezone ?? profile?.timezone ?? 'UTC';

  return (
    <Stack gap="xs">
      <Text variant="caption" color="textMuted">{t('home.basedOnDevice')}</Text>
      <PrayerTimesCard
        lat={location.lat}
        lng={location.lng}
        timezone={timezone}
        calcMethod={calcMethod}
        asrSchool={asrSchool}
      />
    </Stack>
  );
}
