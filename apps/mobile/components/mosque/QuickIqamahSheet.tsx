import { useEffect, useMemo, useState } from 'react';
import { Alert, I18nManager, KeyboardAvoidingView, Modal, Platform, Pressable, TextInput, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Stack, Text } from '@tarjiha/ui';
import type { IqamahMode, IqamahRule, PrayerName } from '@tarjiha/core';

import { WEEKDAY_MASK_ALL, upsertIqamahRule } from '@/lib/iqamah';
import { refreshSchedule } from '@/lib/schedule';
import { syncPrayerNotifications } from '@/lib/schedule-sync';
import { useAuth } from '@/hooks/use-auth';

type Props = {
  mosqueId: string;
  prayer: PrayerName | null;
  rules: readonly IqamahRule[];
  onClose: () => void;
  onSaved: (rule: IqamahRule) => void;
};

function pickActiveRule(rules: readonly IqamahRule[], prayer: PrayerName | null): IqamahRule | null {
  if (!prayer) return null;
  const matches = rules.filter((r) => r.prayer === prayer);
  if (matches.length === 0) return null;
  // Prefer the rule covering all weekdays; fall back to the most recently created.
  return (
    matches.find((r) => r.weekdayMask === WEEKDAY_MASK_ALL) ??
    [...matches].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ??
    null
  );
}

function isValidTime(s: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(s.trim());
}

export function QuickIqamahSheet({ mosqueId, prayer, rules, onClose, onSaved }: Props) {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const active = useMemo(() => pickActiveRule(rules, prayer), [rules, prayer]);
  const [mode, setMode] = useState<IqamahMode>('offset');
  const [offset, setOffset] = useState('20');
  const [fixed, setFixed] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!prayer) return;
    setMode(active?.mode ?? 'offset');
    setOffset(active?.offsetMinutes != null ? String(active.offsetMinutes) : '20');
    setFixed(active?.fixedTime ?? '');
  }, [prayer, active]);

  const visible = prayer != null;
  const prayerLabel = prayer ? t(`times.prayers.${prayer}`) : '';

  async function handleSave() {
    if (!prayer) return;
    if (mode === 'offset') {
      const n = Number(offset);
      if (!Number.isInteger(n)) {
        Alert.alert(t('iqamah.manage.invalidOffset'));
        return;
      }
    } else if (!isValidTime(fixed)) {
      Alert.alert(t('iqamah.manage.invalidTime'));
      return;
    }
    setSaving(true);
    try {
      const saved = await upsertIqamahRule({
        id: active?.id,
        mosqueId,
        prayer,
        mode,
        offsetMinutes: mode === 'offset' ? Number(offset) : null,
        fixedTime: mode === 'fixed' ? fixed.trim() : null,
        weekdayMask: active?.weekdayMask ?? WEEKDAY_MASK_ALL,
        validFrom: active?.validFrom ?? null,
        validTo: active?.validTo ?? null,
        note: null,
      });
      onSaved(saved);
      refreshSchedule(mosqueId)
        .then(() => (userId ? syncPrayerNotifications(userId) : null))
        .catch(() => {});
      onClose();
    } catch (e) {
      Alert.alert(String((e as Error).message ?? e));
    } finally {
      setSaving(false);
    }
  }

  function openFullEditor() {
    onClose();
    router.push({ pathname: '/mosque/[id]/iqamah', params: { id: mosqueId } });
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <Pressable
          onPress={onClose}
          style={{ flex: 1, backgroundColor: theme.colors.overlay, justifyContent: 'flex-end' }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              backgroundColor: theme.colors.surface,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              paddingHorizontal: 16,
              paddingTop: 12,
              paddingBottom: Math.max(32, insets.bottom + 16),
              gap: 12,
            }}
          >
          <View
            style={{
              alignSelf: 'center',
              width: 36,
              height: 4,
              borderRadius: 2,
              backgroundColor: theme.colors.border,
              marginBottom: 4,
            }}
          />
          <Stack gap="xs">
            <Text variant="headingSm">
              {t('iqamah.quick.title', { prayer: prayerLabel })}
            </Text>
            <Text variant="caption" color="textMuted">
              {t('iqamah.quick.subtitle')}
            </Text>
          </Stack>

          <View style={{ flexDirection: 'row', gap: 6 }}>
            {(['offset', 'fixed'] as const).map((m) => {
              const selected = mode === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMode(m)}
                  style={{
                    flex: 1,
                    paddingVertical: 10,
                    borderRadius: 10,
                    alignItems: 'center',
                    backgroundColor: selected ? theme.colors.brand : theme.colors.surfaceMuted,
                  }}
                >
                  <Text variant="caption" color={selected ? 'textOnBrand' : 'text'}>
                    {m === 'offset'
                      ? t('iqamah.manage.modeOffset')
                      : t('iqamah.manage.modeFixed')}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {mode === 'offset' ? (
            <Stack gap="xs">
              <Text variant="caption" color="textMuted">
                {t('iqamah.manage.offsetMinutes')}
              </Text>
              <TextInput
                value={offset}
                onChangeText={setOffset}
                keyboardType="number-pad"
                autoFocus
                returnKeyType="done"
                style={{
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  color: theme.colors.text,
                  backgroundColor: theme.colors.surface,
                }}
              />
            </Stack>
          ) : (
            <Stack gap="xs">
              <Text variant="caption" color="textMuted">
                {t('iqamah.manage.fixedTime')}
              </Text>
              <TextInput
                value={fixed}
                onChangeText={setFixed}
                placeholder="13:30"
                placeholderTextColor={theme.colors.textMuted}
                autoFocus
                returnKeyType="done"
                style={{
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  color: theme.colors.text,
                  backgroundColor: theme.colors.surface,
                }}
              />
            </Stack>
          )}

          <Button
            label={saving ? t('iqamah.manage.saving') : t('iqamah.manage.save')}
            onPress={() => void handleSave()}
            disabled={saving}
            fullWidth
          />
          <Pressable
            onPress={openFullEditor}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 8,
              gap: 6,
            }}
          >
            <Text variant="body" style={{ color: theme.colors.brand, fontWeight: '600' }}>
              {t('iqamah.quick.openFull')}
            </Text>
            <MaterialIcons name={I18nManager.isRTL ? 'chevron-left' : 'chevron-right'} size={18} color={theme.colors.brand} />
          </Pressable>
        </Pressable>
      </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
