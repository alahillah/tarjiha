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
import type { IqamahMode, IqamahRule, PrayerName } from '@tarjiha/core';

import { supabase } from '@/lib/supabase';
import {
  PRAYER_NAMES,
  WEEKDAY_MASK_ALL,
  deleteIqamahRule,
  fetchIqamahRules,
  isMosqueAdmin,
  upsertIqamahRule,
} from '@/lib/iqamah';
import { refreshSchedule } from '@/lib/schedule';
import { syncPrayerNotifications } from '@/lib/schedule-sync';
import { useAuth } from '@/hooks/use-auth';

type Draft = {
  id?: string;
  prayer: PrayerName;
  mode: IqamahMode;
  offsetMinutes: string;
  fixedTime: string;
  weekdayMask: number;
  validFrom: string;
  validTo: string;
  note: string;
};

function ruleToDraft(r: IqamahRule): Draft {
  return {
    id: r.id,
    prayer: r.prayer,
    mode: r.mode,
    offsetMinutes: r.offsetMinutes != null ? String(r.offsetMinutes) : '20',
    fixedTime: r.fixedTime ?? '',
    weekdayMask: r.weekdayMask,
    validFrom: r.validFrom ?? '',
    validTo: r.validTo ?? '',
    note: '',
  };
}

function emptyDraft(): Draft {
  return {
    prayer: 'fajr',
    mode: 'offset',
    offsetMinutes: '20',
    fixedTime: '',
    weekdayMask: WEEKDAY_MASK_ALL,
    validFrom: '',
    validTo: '',
    note: '',
  };
}

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

function isValidTime(s: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(s.trim());
}

function isValidDate(s: string): boolean {
  if (!s.trim()) return true;
  return /^\d{4}-\d{2}-\d{2}$/.test(s.trim()) && !Number.isNaN(Date.parse(s));
}

export default function ManageIqamahScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [claimStatus, setClaimStatus] = useState<string | null>(null);
  const [rules, setRules] = useState<IqamahRule[]>([]);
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
      const [admin, r, mosqueRes] = await Promise.all([
        isMosqueAdmin(id, auth.user.id),
        fetchIqamahRules(id),
        supabase.from('mosques').select('claim_status').eq('id', id).maybeSingle(),
      ]);
      if (cancelled) return;
      setIsAdmin(admin);
      setClaimStatus((mosqueRes.data?.claim_status as string | undefined) ?? null);
      setRules(r);
      setDrafts(r.map(ruleToDraft));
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

  function toggleWeekday(idx: number, bit: number) {
    setDrafts((prev) =>
      prev.map((d, i) => {
        if (i !== idx) return d;
        const mask = d.weekdayMask ^ (1 << bit);
        return { ...d, weekdayMask: mask === 0 ? d.weekdayMask : mask };
      }),
    );
  }

  async function saveDraft(idx: number) {
    const d = drafts[idx];
    if (!d || !id) return;
    if (d.mode === 'offset') {
      const n = Number(d.offsetMinutes);
      if (!Number.isInteger(n) || n < 0 || n > 120) {
        Alert.alert(t('iqamah.manage.invalidOffset'));
        return;
      }
    } else if (!isValidTime(d.fixedTime)) {
      Alert.alert(t('iqamah.manage.invalidTime'));
      return;
    }
    if (!isValidDate(d.validFrom) || !isValidDate(d.validTo)) {
      Alert.alert(t('iqamah.manage.invalidTime'));
      return;
    }
    setSavingId(d.id ?? `new-${idx}`);
    try {
      const saved = await upsertIqamahRule({
        id: d.id,
        mosqueId: id,
        prayer: d.prayer,
        mode: d.mode,
        offsetMinutes: d.mode === 'offset' ? Number(d.offsetMinutes) : null,
        fixedTime: d.mode === 'fixed' ? d.fixedTime.trim() : null,
        weekdayMask: d.weekdayMask,
        validFrom: d.validFrom.trim() || null,
        validTo: d.validTo.trim() || null,
        note: d.note.trim() || null,
      });
      setRules((prev) => {
        const without = prev.filter((r) => r.id !== saved.id);
        return [...without, saved].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      });
      setDrafts((prev) => prev.map((x, i) => (i === idx ? ruleToDraft(saved) : x)));
      // Best-effort: refresh server schedule cache, then re-register local
      // notifications so the new iqamah time fires without needing an app restart.
      refreshSchedule(id)
        .then(() => (userId ? syncPrayerNotifications(userId) : null))
        .catch(() => {});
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
    Alert.alert(t('iqamah.manage.deleteConfirm'), undefined, [
      { text: t('iqamah.manage.cancel'), style: 'cancel' },
      {
        text: t('iqamah.manage.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteIqamahRule(d.id!);
            setRules((prev) => prev.filter((r) => r.id !== d.id));
            setDrafts((prev) => prev.filter((_, i) => i !== idx));
            refreshSchedule(id)
              .then(() => (userId ? syncPrayerNotifications(userId) : null))
              .catch(() => {});
          } catch (e) {
            Alert.alert(String((e as Error).message ?? e));
          }
        },
      },
    ]);
  }

  function addRule() {
    setDrafts((prev) => [...prev, emptyDraft()]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('iqamah.manage.title') }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : !isAdmin ? (
          <Text variant="bodyMuted">{t('iqamah.manage.notAdmin')}</Text>
        ) : claimStatus !== 'verified' ? (
          <Card>
            <Stack gap="sm">
              <Text variant="headingSm">{t('iqamah.manage.verifyRequiredTitle')}</Text>
              <Text variant="bodyMuted">{t('iqamah.manage.verifyRequiredBody')}</Text>
              <Button
                label={t('iqamah.manage.verifyAction')}
                onPress={() => router.push({ pathname: '/mosque/[id]/claim', params: { id: id! } })}
              />
            </Stack>
          </Card>
        ) : (
          <Stack gap="md">
            <Text variant="bodyMuted">{t('iqamah.manage.subtitle')}</Text>
            {drafts.length === 0 ? (
              <Text variant="bodyMuted">{t('iqamah.manage.noRulesYet')}</Text>
            ) : null}
            {drafts.map((d, idx) => (
              <Card key={d.id ?? `new-${idx}`}>
                <Stack gap="sm">
                  <Text variant="headingSm">
                    {d.id ? t(`times.prayers.${d.prayer}`) : t('iqamah.manage.newRule')}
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
                            backgroundColor: selected ? theme.colors.brand : theme.colors.surfaceMuted,
                          }}
                        >
                          <Text
                            variant="caption"
                            color={selected ? 'textOnBrand' : 'text'}
                          >
                            {t(`times.prayers.${p === 'jumuah' ? 'dhuhr' : p}`)}
                            {p === 'jumuah' ? ' (Jumu\u02bcah)' : ''}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text variant="caption" color="textMuted">
                    {t('iqamah.manage.mode')}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {(['offset', 'fixed'] as const).map((m) => {
                      const selected = d.mode === m;
                      return (
                        <Pressable
                          key={m}
                          onPress={() => updateDraft(idx, { mode: m })}
                          style={{
                            flex: 1,
                            paddingVertical: 8,
                            borderRadius: 8,
                            alignItems: 'center',
                            backgroundColor: selected ? theme.colors.brand : theme.colors.surfaceMuted,
                          }}
                        >
                          <Text
                            variant="caption"
                            color={selected ? 'textOnBrand' : 'text'}
                          >
                            {m === 'offset'
                              ? t('iqamah.manage.modeOffset')
                              : t('iqamah.manage.modeFixed')}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {d.mode === 'offset' ? (
                    <>
                      <Text variant="caption" color="textMuted">
                        {t('iqamah.manage.offsetMinutes')}
                      </Text>
                      <TextInput
                        value={d.offsetMinutes}
                        onChangeText={(v) => updateDraft(idx, { offsetMinutes: v })}
                        keyboardType="number-pad"
                        style={inputStyle}
                      />
                    </>
                  ) : (
                    <>
                      <Text variant="caption" color="textMuted">
                        {t('iqamah.manage.fixedTime')}
                      </Text>
                      <TextInput
                        value={d.fixedTime}
                        onChangeText={(v) => updateDraft(idx, { fixedTime: v })}
                        placeholder="13:30"
                        placeholderTextColor={theme.colors.textMuted}
                        style={inputStyle}
                      />
                    </>
                  )}

                  <Text variant="caption" color="textMuted">
                    {t('iqamah.manage.weekdays')}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                    {WEEKDAYS.map((bit) => {
                      const on = (d.weekdayMask & (1 << bit)) !== 0;
                      return (
                        <Pressable
                          key={bit}
                          onPress={() => toggleWeekday(idx, bit)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 8,
                            backgroundColor: on ? theme.colors.brand : theme.colors.surfaceMuted,
                          }}
                        >
                          <Text variant="caption" color={on ? 'textOnBrand' : 'text'}>
                            {t(`iqamah.manage.weekdayShort.${bit}` as const)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <DateRangeFields
                    draft={d}
                    onChange={(patch) => updateDraft(idx, patch)}
                    inputStyle={inputStyle}
                    theme={theme}
                    t={t}
                  />

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button
                      label={
                        savingId === (d.id ?? `new-${idx}`)
                          ? t('iqamah.manage.saving')
                          : t('iqamah.manage.save')
                      }
                      variant="primary"
                      onPress={() => saveDraft(idx)}
                      disabled={savingId !== null}
                    />
                    <Button
                      label={t('iqamah.manage.delete')}
                      variant="danger"
                      onPress={() => removeDraft(idx)}
                      disabled={savingId !== null}
                    />
                  </View>
                </Stack>
              </Card>
            ))}
            <Button label={t('iqamah.manage.addRule')} variant="secondary" onPress={addRule} />
            <Button
              label={t('iqamah.manage.cancel')}
              variant="ghost"
              onPress={() => router.back()}
            />
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}

type DateRangeFieldsProps = {
  draft: Draft;
  onChange: (patch: Partial<Draft>) => void;
  inputStyle: object;
  theme: ReturnType<typeof useUnistyles>['theme'];
  t: ReturnType<typeof useTranslation>['t'];
};

function DateRangeFields({ draft, onChange, inputStyle, theme, t }: DateRangeFieldsProps) {
  // Auto-expand for existing rules that already carry a date range so admins
  // can see / edit it. Brand-new rules start collapsed so the optional fields
  // don't read as required defaults.
  const hasDates = !!draft.validFrom || !!draft.validTo;
  const [expanded, setExpanded] = useState(hasDates);

  if (!expanded) {
    return (
      <Pressable
        onPress={() => setExpanded(true)}
        accessibilityRole="button"
        style={{ paddingVertical: 4 }}
      >
        <Text variant="caption" style={{ color: theme.colors.brand, fontWeight: '600' }}>
          {t('iqamah.manage.dateRangeShow')}
        </Text>
      </Pressable>
    );
  }

  return (
    <Stack gap="xs">
      <Pressable
        onPress={() => {
          setExpanded(false);
          onChange({ validFrom: '', validTo: '' });
        }}
        accessibilityRole="button"
        style={{ alignSelf: 'flex-start', paddingVertical: 2 }}
      >
        <Text variant="caption" style={{ color: theme.colors.brand, fontWeight: '600' }}>
          {t('iqamah.manage.dateRangeHide')}
        </Text>
      </Pressable>
      <Text variant="caption" color="textMuted">
        {t('iqamah.manage.dateRangeOptional')}
      </Text>
      <Text variant="caption" color="textMuted">
        {t('iqamah.manage.validFrom')}
      </Text>
      <TextInput
        value={draft.validFrom}
        onChangeText={(v) => onChange({ validFrom: v })}
        placeholder={t('iqamah.manage.validFromPlaceholder')}
        placeholderTextColor={theme.colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        style={inputStyle}
      />
      <Text variant="caption" color="textMuted">
        {t('iqamah.manage.validTo')}
      </Text>
      <TextInput
        value={draft.validTo}
        onChangeText={(v) => onChange({ validTo: v })}
        placeholder={t('iqamah.manage.validToPlaceholder')}
        placeholderTextColor={theme.colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        style={inputStyle}
      />
    </Stack>
  );
}
