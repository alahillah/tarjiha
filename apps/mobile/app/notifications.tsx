import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, Switch, View } from 'react-native';
import { Stack as NavStack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import * as Notifications from 'expo-notifications';
import * as Location from 'expo-location';

import { Box, Button, Card, Stack, Text } from '@tarjiha/ui';

import { useAuth } from '@/hooks/use-auth';
import { useProfile } from '@/hooks/use-profile';
import { registerDeviceForUser } from '@/lib/notifications';
import { ensureBackgroundLocationPermission } from '@/lib/geofencing';
import { syncPrayerNotifications } from '@/lib/schedule-sync';
import { DEFAULT_NOTIF_PREFS, type NotifPrefs } from '@/lib/onboarding-state';

type PrayerKey = keyof NotifPrefs['perPrayer'];
const PRAYERS: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jumuah'];

const readPrefs = (raw: unknown): NotifPrefs => {
  if (!raw || typeof raw !== 'object') return DEFAULT_NOTIF_PREFS;
  const v = raw as Partial<NotifPrefs>;
  return {
    ...DEFAULT_NOTIF_PREFS,
    ...v,
    perPrayer: { ...DEFAULT_NOTIF_PREFS.perPrayer, ...(v.perPrayer ?? {}) },
  };
};

export default function NotificationsScreen() {
  const { t } = useTranslation('more');
  const { theme } = useUnistyles();
  const { isAnonymous } = useAuth();
  const { profile, updateProfile } = useProfile();
  const [prefs, setPrefs] = useState<NotifPrefs>(DEFAULT_NOTIF_PREFS);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setPrefs(readPrefs(profile?.notif_prefs));
    setDirty(false);
  }, [profile?.notif_prefs]);

  const update = (next: NotifPrefs) => {
    setPrefs(next);
    setDirty(true);
  };

  const onSave = useCallback(async () => {
    setSaving(true);
    try {
      await updateProfile({ notif_prefs: prefs });
      const wantsNotifs =
        prefs.adhan || prefs.iqamah || prefs.sunrise || Object.values(prefs.perPrayer).some(Boolean);
      if (wantsNotifs && profile?.id) {
        // Opt-in: request notification permission + register the push token.
        // Works for guests too — they have an anonymous profile.
        await registerDeviceForUser(profile.id, { requestIfNeeded: true });
        if (Platform.OS !== 'web') {
          const perm = await Notifications.getPermissionsAsync().catch(() => null);
          if (perm?.status === 'granted') {
            // Guests have no joined mosque, so prayer times come from device
            // location — request it here. (Real users already granted it via
            // onboarding / Discover, and joined mosques use mosque coordinates.)
            if (isAnonymous) {
              await Location.requestForegroundPermissionsAsync().catch(() => null);
            }
            await ensureBackgroundLocationPermission().catch(() => false);
            // Schedule now instead of waiting for the next app foreground.
            await syncPrayerNotifications(profile.id);
          }
        }
      }
      setDirty(false);
      Alert.alert(t('notifications.saved'));
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setSaving(false);
    }
  }, [prefs, updateProfile, profile?.id, isAnonymous, t]);

  const switchTrack = { false: theme.colors.border, true: theme.colors.brand };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('rows.notifications'), headerShown: true }} />
      <Box paddingX="lg" paddingY="lg" gap="lg">
        <Text variant="bodyMuted">{t('notifications.intro')}</Text>

        <Card>
          <Stack gap="md">
            <Text variant="headingSm">{t('notifications.master')}</Text>
            <ToggleRow
              label={t('notifications.adhan')}
              value={prefs.adhan}
              onChange={(v) => update({ ...prefs, adhan: v })}
              track={switchTrack}
            />
            <ToggleRow
              label={t('notifications.iqamah')}
              value={prefs.iqamah}
              onChange={(v) => update({ ...prefs, iqamah: v })}
              track={switchTrack}
            />
            <ToggleRow
              label={t('notifications.sunrise')}
              value={prefs.sunrise}
              onChange={(v) => update({ ...prefs, sunrise: v })}
              track={switchTrack}
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap="md">
            <Text variant="headingSm">{t('notifications.perPrayer')}</Text>
            {PRAYERS.map((p) => (
              <ToggleRow
                key={p}
                label={t(`notifications.prayer.${p}`)}
                value={prefs.perPrayer[p]}
                onChange={(v) =>
                  update({ ...prefs, perPrayer: { ...prefs.perPrayer, [p]: v } })
                }
                track={switchTrack}
              />
            ))}
          </Stack>
        </Card>

        <Text variant="caption" color="textMuted">{t('notifications.locationNote')}</Text>

        <Button onPress={onSave} loading={saving} disabled={!dirty || saving} label={t('notifications.save')} />
      </Box>
    </ScrollView>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
  track,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  track: { false: string; true: string };
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text variant="body">{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={track} />
    </View>
  );
}
