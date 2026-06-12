import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { Stack as NavStack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';
import type { PrayerName, PrayerOverride } from '@tarjiha/core';

import { supabase } from '@/lib/supabase';
import { isMosqueAdmin } from '@/lib/iqamah';
import {
  deletePrayerOverride,
  fetchPrayerOverrides,
  upsertPrayerOverride,
} from '@/lib/prayer-overrides';
import { refreshSchedule } from '@/lib/schedule';
import { ProGate } from '@/components/pro-gate';

const PRAYER_NAMES: ReadonlyArray<PrayerName> = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
  'jumuah',
];

type Draft = {
  id?: string;
  onDate: string;
  prayer: PrayerName;
  adhanTime: string;
  iqamahTime: string;
  note: string;
  noteI18n?: Record<string, string>;
};

function overrideToDraft(o: PrayerOverride, lang: string): Draft {
  const note = o.note ?? undefined;
  return {
    id: o.id,
    onDate: o.onDate,
    prayer: o.prayer,
    adhanTime: o.adhanTime ?? '',
    iqamahTime: o.iqamahTime ?? '',
    note: note?.[lang] ?? note?.en ?? (note ? Object.values(note)[0] ?? '' : ''),
    noteI18n: note,
  };
}

function isValidTime(s: string): boolean {
  if (!s.trim()) return true;
  return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(s.trim());
}

function isValidDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s.trim()) && !Number.isNaN(Date.parse(s));
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

export default function ManageOverridesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        if (!cancelled) {
          setIsAdmin(false);
          setLoading(false);
        }
        return;
      }
      const admin = await isMosqueAdmin(id, auth.user.id);
      const list = await fetchPrayerOverrides(id);
      if (cancelled) return;
      setIsAdmin(admin);
      setDrafts(list.map((o) => overrideToDraft(o, i18n.language)));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const inputStyle = useMemo(
    () => ({
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 8,
      color: theme.colors.text,
      backgroundColor: theme.colors.surface,
    }),
    [theme.colors.border, theme.colors.text, theme.colors.surface],
  );

  function updateDraft(idx: number, patch: Partial<Draft>) {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  }

  async function saveDraft(idx: number) {
    const d = drafts[idx];
    if (!d || !id) return;
    if (!isValidDate(d.onDate)) {
      Alert.alert(t('overrides.manage.invalidDate'));
      return;
    }
    if (!isValidTime(d.adhanTime) || !isValidTime(d.iqamahTime)) {
      Alert.alert(t('overrides.manage.invalidTime'));
      return;
    }
    if (!d.adhanTime.trim() && !d.iqamahTime.trim()) {
      Alert.alert(t('overrides.manage.needOneValue'));
      return;
    }
    setSavingId(d.id ?? `new-${idx}`);
    try {
      const lang = i18n.language;
      const trimmed = d.note.trim();
      const mergedNote: Record<string, string> = { ...(d.noteI18n ?? {}) };
      if (trimmed) mergedNote[lang] = trimmed;
      else delete mergedNote[lang];
      const saved = await upsertPrayerOverride({
        id: d.id,
        mosqueId: id,
        onDate: d.onDate.trim(),
        prayer: d.prayer,
        adhanTime: d.adhanTime.trim() || null,
        iqamahTime: d.iqamahTime.trim() || null,
        note: Object.keys(mergedNote).length > 0 ? mergedNote : null,
      });
      setDrafts((prev) => prev.map((x, i) => (i === idx ? overrideToDraft(saved, lang) : x)));
      refreshSchedule(id).catch(() => {});
    } catch (e) {
      Alert.alert(String((e as Error).message ?? e));
    } finally {
      setSavingId(null);
    }
  }

  async function removeDraft(idx: number) {
    const d = drafts[idx];
    if (!d) return;
    if (!d.id) {
      setDrafts((prev) => prev.filter((_, i) => i !== idx));
      return;
    }
    Alert.alert(t('overrides.manage.deleteConfirm'), undefined, [
      { text: t('overrides.manage.cancel'), style: 'cancel' },
      {
        text: t('overrides.manage.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePrayerOverride(d.id!);
            setDrafts((prev) => prev.filter((_, i) => i !== idx));
            refreshSchedule(id).catch(() => {});
          } catch (e) {
            Alert.alert(String((e as Error).message ?? e));
          }
        },
      },
    ]);
  }

  function addOverride() {
    setDrafts((prev) => [
      ...prev,
      {
        onDate: todayIso(),
        prayer: 'fajr',
        adhanTime: '',
        iqamahTime: '',
        note: '',
      },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('overrides.manage.title') }} />
      <ProGate mosqueId={id} feature="overrides">
      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : !isAdmin ? (
          <Text variant="bodyMuted">{t('overrides.manage.notAdmin')}</Text>
        ) : (
          <Stack gap="md">
            <Text variant="bodyMuted">{t('overrides.manage.subtitle')}</Text>
            {drafts.length === 0 ? (
              <Text variant="bodyMuted">{t('overrides.manage.noOverridesYet')}</Text>
            ) : null}
            {drafts.map((d, idx) => (
              <Card key={d.id ?? `new-${idx}`}>
                <Stack gap="sm">
                  <Text variant="caption" color="textMuted">
                    {t('overrides.manage.date')}
                  </Text>
                  <TextInput
                    value={d.onDate}
                    onChangeText={(v) => updateDraft(idx, { onDate: v })}
                    placeholder="2025-03-30"
                    placeholderTextColor={theme.colors.textMuted}
                    style={inputStyle}
                  />

                  <Text variant="caption" color="textMuted">
                    {t('overrides.manage.prayer')}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {PRAYER_NAMES.map((p) => {
                      const selected = d.prayer === p;
                      return (
                        <Pressable
                          key={p}
                          onPress={() => updateDraft(idx, { prayer: p })}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 999,
                            backgroundColor: selected
                              ? theme.colors.brand
                              : theme.colors.surfaceMuted,
                          }}
                        >
                          <Text variant="caption" color={selected ? 'textOnBrand' : 'text'}>
                            {t(`times.prayers.${p}`)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text variant="caption" color="textMuted">
                    {t('overrides.manage.adhanTime')}
                  </Text>
                  <TextInput
                    value={d.adhanTime}
                    onChangeText={(v) => updateDraft(idx, { adhanTime: v })}
                    placeholder="06:00"
                    placeholderTextColor={theme.colors.textMuted}
                    style={inputStyle}
                  />

                  <Text variant="caption" color="textMuted">
                    {t('overrides.manage.iqamahTime')}
                  </Text>
                  <TextInput
                    value={d.iqamahTime}
                    onChangeText={(v) => updateDraft(idx, { iqamahTime: v })}
                    placeholder="06:30"
                    placeholderTextColor={theme.colors.textMuted}
                    style={inputStyle}
                  />

                  <Text variant="caption" color="textMuted">
                    {t('overrides.manage.note')}
                  </Text>
                  <TextInput
                    value={d.note}
                    onChangeText={(v) => updateDraft(idx, { note: v })}
                    style={inputStyle}
                  />

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button
                      label={
                        savingId === (d.id ?? `new-${idx}`)
                          ? t('overrides.manage.saving')
                          : t('overrides.manage.save')
                      }
                      variant="primary"
                      onPress={() => saveDraft(idx)}
                      disabled={savingId !== null}
                    />
                    <Button
                      label={t('overrides.manage.delete')}
                      variant="danger"
                      onPress={() => removeDraft(idx)}
                      disabled={savingId !== null}
                    />
                  </View>
                </Stack>
              </Card>
            ))}
            <Button
              label={t('overrides.manage.addOverride')}
              variant="secondary"
              onPress={addOverride}
            />
            <Button
              label={t('overrides.manage.cancel')}
              variant="ghost"
              onPress={() => router.back()}
            />
          </Stack>
        )}
      </ScrollView>
      </ProGate>
    </View>
  );
}
