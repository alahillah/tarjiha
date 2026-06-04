import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, Switch, View } from 'react-native';
import { Stack as NavStack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Card, Stack, Text } from '@tarjiha/ui';

import { useProfile } from '@/hooks/use-profile';
import { registerDeviceForUser } from '@/lib/notifications';
import { DEFAULT_NOTIF_PREFS, type NotifPrefs } from '@/lib/onboarding-state';
import {
  isBackgroundLocationSyncActive,
  startBackgroundLocationSync,
  stopBackgroundLocationSync,
} from '@/lib/geofence-sync';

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
  const { profile, updateProfile } = useProfile();
  const [prefs, setPrefs] = useState<NotifPrefs>(DEFAULT_NOTIF_PREFS);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [travel, setTravel] = useState(false);
  const [travelBusy, setTravelBusy] = useState(false);

  useEffect(() => {
    setPrefs(readPrefs(profile?.notif_prefs));
    setDirty(false);
  }, [profile?.notif_prefs]);

  useEffect(() => {
    void isBackgroundLocationSyncActive().then(setTravel);
  }, []);

  const onToggleTravel = useCallback(async (next: boolean) => {
    setTravelBusy(true);
    try {
      if (next) {
        const ok = await startBackgroundLocationSync({ request: true });
        setTravel(ok);
        if (!ok) Alert.alert(t('notifications.travel'), t('notifications.travelDenied'));
      } else {
        await stopBackgroundLocationSync();
        setTravel(false);
      }
    } finally {
      setTravelBusy(false);
    }
  }, [t]);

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
        await registerDeviceForUser(profile.id, { requestIfNeeded: true });
      }
      setDirty(false);
      Alert.alert(t('notifications.saved'));
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setSaving(false);
    }
  }, [prefs, updateProfile, profile?.id, t]);

  const switchTrack = { false: theme.colors.border, true: theme.colors.brand };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('rows.notifications'), headerShown: true }} />
      <Box paddingX="xl" paddingY="lg" gap="lg">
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
            <Text variant="bodyMuted">{t('notifications.sunriseHint')}</Text>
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

        {Platform.OS !== 'web' && (
          <Card>
            <Stack gap="md">
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text variant="body">{t('notifications.travel')}</Text>
                <Switch
                  value={travel}
                  onValueChange={(v) => void onToggleTravel(v)}
                  disabled={travelBusy}
                  trackColor={switchTrack}
                />
              </View>
              <Text variant="bodyMuted">{t('notifications.travelHint')}</Text>
            </Stack>
          </Card>
        )}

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
