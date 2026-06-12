import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { useProfile } from '@/hooks/use-profile';
import { registerDeviceForUser } from '@/lib/notifications';

import { DEFAULT_NOTIF_PREFS, type NotifPrefs } from '@/lib/onboarding-state';

type PrayerKey = keyof NotifPrefs['perPrayer'];
const PRAYERS: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jumuah'];

const readProfilePrefs = (raw: unknown): NotifPrefs => {
  if (!raw || typeof raw !== 'object') return DEFAULT_NOTIF_PREFS;
  const partial = raw as Partial<NotifPrefs>;
  return {
    ...DEFAULT_NOTIF_PREFS,
    ...partial,
    perPrayer: { ...DEFAULT_NOTIF_PREFS.perPrayer, ...(partial.perPrayer ?? {}) },
  };
};

export default function NotifsStep() {
  const { t } = useTranslation('onboarding');
  const { theme } = useUnistyles();
  const { profile, updateProfile } = useProfile();
  const [prefs, setPrefs] = useState<NotifPrefs>(() => readProfilePrefs(profile?.notif_prefs));
  const [isSaving, setIsSaving] = useState(false);

  const togglePrayer = (p: PrayerKey) =>
    setPrefs((prev) => ({
      ...prev,
      perPrayer: { ...prev.perPrayer, [p]: !prev.perPrayer[p] },
    }));

  const handleFinish = useCallback(async () => {
    setIsSaving(true);
    try {
      await updateProfile({
        notif_prefs: prefs,
        onboarded_at: new Date().toISOString(),
      });
      const wantsNotifs =
        prefs.adhan || prefs.iqamah || Object.values(prefs.perPrayer).some(Boolean);
      if (wantsNotifs && profile?.id) {
        await registerDeviceForUser(profile.id, { requestIfNeeded: true });
      }
      router.replace('/');
    } finally {
      setIsSaving(false);
    }
  }, [prefs, updateProfile, profile?.id]);

  const switchTrack = { false: theme.colors.border, true: theme.colors.brand };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: 64 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <Box paddingX="lg" paddingY="xl" gap="xl">
          <Stack gap="sm">
            <Text variant="caption" color="textMuted">
              {t('step', { current: 3, total: 3 })}
            </Text>
            <Text variant="displayMd">{t('notifs.title')}</Text>
            <Text variant="bodyMuted">{t('notifs.subtitle')}</Text>
          </Stack>

          <Stack gap="md">
            <ToggleRow
              label={t('notifs.adhan')}
              value={prefs.adhan}
              onValueChange={(v) => setPrefs((p) => ({ ...p, adhan: v }))}
              theme={theme}
              switchTrack={switchTrack}
            />
            <ToggleRow
              label={t('notifs.iqamah')}
              value={prefs.iqamah}
              onValueChange={(v) => setPrefs((p) => ({ ...p, iqamah: v }))}
              theme={theme}
              switchTrack={switchTrack}
            />
          </Stack>

          <Stack gap="sm">
            <Text variant="label">{t('notifs.perPrayer')}</Text>
            <Stack gap="sm">
              {PRAYERS.map((p) => (
                <ToggleRow
                  key={p}
                  label={t(`notifs.${p}`)}
                  value={prefs.perPrayer[p]}
                  onValueChange={() => togglePrayer(p)}
                  theme={theme}
                  switchTrack={switchTrack}
                />
              ))}
            </Stack>
          </Stack>

          <Stack gap="sm">
            <Text variant="label">{t('notifs.sound')}</Text>
            <Stack direction="row" gap="sm">
              {(['adhan', 'beep', 'silent'] as const).map((s) => (
                <Pressable
                  key={s}
                  onPress={() => setPrefs((p) => ({ ...p, sound: s }))}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: prefs.sound === s }}
                  style={[
                    styles.soundChip,
                    {
                      flex: 1,
                      backgroundColor:
                        prefs.sound === s ? theme.colors.brandSoft : theme.colors.surface,
                      borderColor:
                        prefs.sound === s ? theme.colors.brand : theme.colors.border,
                      borderRadius: theme.radii.md,
                    },
                  ]}
                >
                  <Text variant="body" align="center">
                    {t(`notifs.sound${s.charAt(0).toUpperCase()}${s.slice(1)}` as
                      | 'notifs.soundAdhan'
                      | 'notifs.soundBeep'
                      | 'notifs.soundSilent')}
                  </Text>
                </Pressable>
              ))}
            </Stack>
          </Stack>

          <Button
            label={t('finish')}
            onPress={handleFinish}
            loading={isSaving}
            fullWidth
            size="lg"
          />
        </Box>
      </ScrollView>
    </View>
  );
}

interface ToggleRowProps {
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  theme: { colors: { surface: string; border: string; brand: string } };
  switchTrack: { false: string; true: string };
}

function ToggleRow({ label, value, onValueChange, theme, switchTrack }: ToggleRowProps) {
  return (
    <View
      style={[
        styles.row,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
      ]}
    >
      <Text variant="body" style={{ flex: 1 }}>
        {label}
      </Text>
      <Switch value={value} onValueChange={onValueChange} trackColor={switchTrack} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 10,
    minHeight: 52,
  },
  soundChip: {
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
});
