import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Switch, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Card, Stack, Text } from '@tarjiha/ui';

import { useAuth } from '@/hooks/use-auth';
import {
  getMembership,
  joinMosque,
  leaveMosque,
  PRAYER_KEYS,
  updateMemberNotifPrefs,
  type Membership,
  type NotifPrefs,
  type PrayerKey,
} from '@/lib/mosques';
import {
  cancelPrayerNotificationsForMosque,
  syncPrayerNotifications,
} from '@/lib/schedule-sync';

type Props = { mosqueId: string };

function readBool(value: boolean | undefined, fallback: boolean): boolean {
  return value === undefined ? fallback : value;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Box>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <Text style={{ flex: 1 }}>{label}</Text>
        {children}
      </View>
    </Box>
  );
}

export function MembershipCard({ mosqueId }: Props) {
  const { user } = useAuth();
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [membership, setMembership] = useState<Membership | null>(null);

  const userId = user?.id;

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const m = await getMembership(mosqueId, userId);
        if (!cancelled) setMembership(m);
      } catch (e) {
        console.warn('getMembership error', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mosqueId, userId]);

  const handleJoin = useCallback(async () => {
    if (!userId) return;
    setBusy(true);
    try {
      const m = await joinMosque(mosqueId, userId);
      setMembership(m);
      void syncPrayerNotifications(userId);
    } catch (e) {
      console.warn('joinMosque error', e);
      Alert.alert(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }, [mosqueId, userId]);

  const handleLeave = useCallback(async () => {
    if (!userId) return;
    setBusy(true);
    try {
      await leaveMosque(mosqueId, userId);
      setMembership(null);
      await cancelPrayerNotificationsForMosque(mosqueId);
    } catch (e) {
      console.warn('leaveMosque error', e);
      Alert.alert(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }, [mosqueId, userId]);

  const persistPrefs = useCallback(
    async (next: NotifPrefs) => {
      if (!userId || !membership) return;
      const prev = membership;
      setMembership({ ...membership, notif_prefs: next });
      try {
        await updateMemberNotifPrefs(mosqueId, userId, next);
        void syncPrayerNotifications(userId);
      } catch (e) {
        console.warn('updateMemberNotifPrefs', e);
        setMembership(prev);
        Alert.alert(t('membership.error'));
      }
    },
    [membership, mosqueId, t, userId]
  );

  const togglePerPrayer = useCallback(
    (key: PrayerKey, value: boolean) => {
      const prefs = membership?.notif_prefs ?? {};
      const next: NotifPrefs = {
        ...prefs,
        perPrayer: { ...(prefs.perPrayer ?? {}), [key]: value },
      };
      void persistPrefs(next);
    },
    [membership, persistPrefs]
  );

  const toggleMaster = useCallback(
    (key: 'adhan' | 'iqamah', value: boolean) => {
      const prefs = membership?.notif_prefs ?? {};
      void persistPrefs({ ...prefs, [key]: value });
    },
    [membership, persistPrefs]
  );

  const setSound = useCallback(
    (sound: NonNullable<NotifPrefs['sound']>) => {
      const prefs = membership?.notif_prefs ?? {};
      void persistPrefs({ ...prefs, sound });
    },
    [membership, persistPrefs]
  );

  const setDndField = useCallback(
    (field: 'from' | 'to', value: string) => {
      const prefs = membership?.notif_prefs ?? {};
      const dnd = prefs.dnd ?? { from: null, to: null };
      const cleaned = value.trim() === '' ? null : value.trim();
      void persistPrefs({ ...prefs, dnd: { ...dnd, [field]: cleaned } });
    },
    [membership, persistPrefs]
  );

  const clearDnd = useCallback(() => {
    const prefs = membership?.notif_prefs ?? {};
    void persistPrefs({ ...prefs, dnd: { from: null, to: null } });
  }, [membership, persistPrefs]);

  if (!userId) {
    return (
      <Card>
        <Text variant="bodyMuted">{t('membership.loginRequired')}</Text>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card>
        <ActivityIndicator color={theme.colors.brand} />
      </Card>
    );
  }

  if (!membership) {
    return (
      <Card>
        <Stack gap="sm">
          <Text variant="headingMd">{t('membership.title')}</Text>
          <Text variant="bodyMuted">{t('membership.subtitle')}</Text>
          <Button
            label={busy ? t('membership.joining') : t('membership.join')}
            onPress={handleJoin}
            disabled={busy}
          />
        </Stack>
      </Card>
    );
  }

  const prefs = membership.notif_prefs ?? {};
  const adhanOn = readBool(prefs.adhan, true);
  const iqamahOn = readBool(prefs.iqamah, true);
  const perPrayer = prefs.perPrayer ?? {};
  const currentSound: NonNullable<NotifPrefs['sound']> = prefs.sound ?? 'adhan';
  const dnd = prefs.dnd ?? { from: null, to: null };
  const soundOptions: { key: NonNullable<NotifPrefs['sound']>; label: string }[] = [
    { key: 'adhan', label: t('membership.sounds.adhan') },
    { key: 'beep', label: t('membership.sounds.beep') },
    { key: 'silent', label: t('membership.sounds.silent') },
  ];

  return (
    <Card>
      <Stack gap="md">
        <Stack gap="xs">
          <Text variant="headingMd">{t('membership.title')}</Text>
          <Text variant="bodyMuted">{t('membership.joined')}</Text>
        </Stack>

        <Stack gap="sm">
          <Row label={t('membership.adhanMaster')}>
            <Switch
              value={adhanOn}
              onValueChange={(v) => toggleMaster('adhan', v)}
              trackColor={{ true: theme.colors.brand, false: theme.colors.border }}
            />
          </Row>
          <Row label={t('membership.iqamahMaster')}>
            <Switch
              value={iqamahOn}
              onValueChange={(v) => toggleMaster('iqamah', v)}
              trackColor={{ true: theme.colors.brand, false: theme.colors.border }}
            />
          </Row>
        </Stack>

        <Stack gap="sm">
          <Text variant="label">{t('membership.perPrayer')}</Text>
          {PRAYER_KEYS.map((k) => (
            <Row key={k} label={t(`membership.prayers.${k}`)}>
              <Switch
                value={readBool(perPrayer[k], true)}
                onValueChange={(v) => togglePerPrayer(k, v)}
                trackColor={{ true: theme.colors.brand, false: theme.colors.border }}
              />
            </Row>
          ))}
        </Stack>

        <Stack gap="sm">
          <Text variant="label">{t('membership.sound')}</Text>
          <View style={{ flexDirection: 'row', gap: theme.spacing.xs, flexWrap: 'wrap' }}>
            {soundOptions.map((opt) => {
              const active = currentSound === opt.key;
              return (
                <Pressable key={opt.key} onPress={() => setSound(opt.key)}>
                  <View
                    style={{
                      paddingHorizontal: theme.spacing.md,
                      paddingVertical: theme.spacing.xs,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: active ? theme.colors.brand : theme.colors.border,
                      backgroundColor: active ? theme.colors.brandSoft : 'transparent',
                    }}
                  >
                    <Text variant="label" color={active ? 'brand' : 'text'}>
                      {opt.label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Stack>

        <Stack gap="sm">
          <Text variant="label">{t('membership.dnd')}</Text>
          <Text variant="caption" color="textMuted">
            {t('membership.dndHint')}
          </Text>
          <View style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text variant="caption" color="textMuted">
                {t('membership.dndFrom')}
              </Text>
              <TextInput
                value={dnd.from ?? ''}
                onChangeText={(v) => setDndField('from', v)}
                placeholder="22:00"
                placeholderTextColor={theme.colors.textMuted}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                style={{
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  borderRadius: 8,
                  paddingHorizontal: theme.spacing.sm,
                  paddingVertical: theme.spacing.xs,
                  color: theme.colors.text,
                  backgroundColor: theme.colors.surface,
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="caption" color="textMuted">
                {t('membership.dndTo')}
              </Text>
              <TextInput
                value={dnd.to ?? ''}
                onChangeText={(v) => setDndField('to', v)}
                placeholder="06:00"
                placeholderTextColor={theme.colors.textMuted}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                style={{
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  borderRadius: 8,
                  paddingHorizontal: theme.spacing.sm,
                  paddingVertical: theme.spacing.xs,
                  color: theme.colors.text,
                  backgroundColor: theme.colors.surface,
                }}
              />
            </View>
          </View>
          {dnd.from || dnd.to ? (
            <Pressable onPress={clearDnd}>
              <Text variant="label" color="brand">
                {t('membership.dndClear')}
              </Text>
            </Pressable>
          ) : null}
        </Stack>

        <Button
          label={busy ? t('membership.leaving') : t('membership.leave')}
          variant="ghost"
          onPress={handleLeave}
          disabled={busy}
        />
      </Stack>
    </Card>
  );
}
