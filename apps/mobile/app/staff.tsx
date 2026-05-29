import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Stack as NavStack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import { supabase } from '@/lib/supabase';
import { pickLocalizedName } from '@/lib/mosques';
import {
  decideClaim,
  getClaimEvidenceSignedUrl,
  isStaff,
  listAuditEntries,
  listOpenFlags,
  listPendingClaims,
  resolveFlag,
  type AuditEntry,
  type OpenFlag,
  type PendingClaim,
} from '@/lib/staff';

type Tab = 'claims' | 'flags' | 'audit';

export default function StaffScreen() {
  const { i18n, t } = useTranslation('staff');
  const { theme } = useUnistyles();

  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [tab, setTab] = useState<Tab>('claims');
  const [claims, setClaims] = useState<PendingClaim[]>([]);
  const [flags, setFlags] = useState<OpenFlag[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [c, f, a] = await Promise.all([listPendingClaims(), listOpenFlags(), listAuditEntries()]);
    setClaims(c);
    setFlags(f);
    setAudit(a);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        if (!cancelled) setLoading(false);
        return;
      }
      try {
        const ok = await isStaff(auth.user.id);
        if (cancelled) return;
        setAllowed(ok);
        if (ok) await refresh();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const onDecide = async (claim: PendingClaim, approve: boolean) => {
    setBusyId(claim.id);
    try {
      await decideClaim(claim.id, approve, notesById[claim.id]);
      Alert.alert(approve ? t('claims.approved') : t('claims.rejected'));
      await refresh();
    } catch (e) {
      Alert.alert(t('claims.error'), String((e as Error)?.message ?? e));
    } finally {
      setBusyId(null);
    }
  };

  const onResolve = async (flag: OpenFlag, archive: boolean) => {
    setBusyId(flag.id);
    try {
      await resolveFlag(flag.id, archive, notesById[flag.id]);
      Alert.alert(t('flags.resolved'));
      await refresh();
    } catch (e) {
      Alert.alert(t('flags.error'), String((e as Error)?.message ?? e));
    } finally {
      setBusyId(null);
    }
  };

  const openEvidence = async (path: string) => {
    try {
      const { url, error } = await getClaimEvidenceSignedUrl(path);
      if (error || !url) {
        Alert.alert(
          t('claims.error'),
          error?.message ??
            t('claims.evidenceUnavailable', {
              defaultValue: 'Could not open evidence file.',
            }),
        );
        return;
      }
      const canOpen = await Linking.canOpenURL(url);
      if (!canOpen) {
        Alert.alert(
          t('claims.error'),
          t('claims.evidenceUnavailable', {
            defaultValue: 'Could not open evidence file.',
          }),
        );
        return;
      }
      await Linking.openURL(url);
    } catch (e) {
      Alert.alert(t('claims.error'), String((e as Error)?.message ?? e));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('title'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : !allowed ? (
          <Text variant="bodyMuted">{t('notAllowed')}</Text>
        ) : (
          <Stack gap="md">
            <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
              {(['claims', 'flags', 'audit'] as Tab[]).map((k) => {
                const active = tab === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => setTab(k)}
                    style={{
                      flex: 1,
                      paddingVertical: theme.spacing.sm,
                      borderRadius: theme.radii.md,
                      borderWidth: 1,
                      borderColor: active ? theme.colors.brand : theme.colors.border,
                      backgroundColor: active ? theme.colors.surfaceMuted : 'transparent',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontWeight: active ? '700' : '500' }}>{t(`tabs.${k}`)}</Text>
                  </Pressable>
                );
              })}
            </View>

            {tab === 'claims' ? (
              claims.length === 0 ? (
                <Text variant="bodyMuted">{t('claims.empty')}</Text>
              ) : (
                claims.map((c) => (
                  <Card key={c.id}>
                    <Stack gap="sm">
                      <Text variant="headingSm">{pickLocalizedName(c.mosque_name, i18n.language)}</Text>
                      {(c.mosque_city || c.mosque_country) ? (
                        <Text variant="bodyMuted">
                          {[c.mosque_city, c.mosque_country].filter(Boolean).join(' · ')}
                        </Text>
                      ) : null}
                      <Text variant="bodyMuted">
                        {t('claims.method')}: {t(`claims.methods.${c.method}`, { defaultValue: c.method })}
                      </Text>
                      <Text variant="bodyMuted">{c.claimant_email ?? c.claimant_name ?? c.claimant_id}</Text>
                      {c.contact_phone ? (
                        <Text>{t('claims.phone')}: {c.contact_phone}</Text>
                      ) : null}
                      {c.notes ? <Text>{t('claims.notes')}: {c.notes}</Text> : null}
                      {c.evidence_url ? (
                        <Button
                          label={t('claims.openEvidence')}
                          variant="ghost"
                          onPress={() => openEvidence(c.evidence_url!)}
                        />
                      ) : null}
                      <TextInput
                        value={notesById[c.id] ?? ''}
                        onChangeText={(v) => setNotesById((m) => ({ ...m, [c.id]: v }))}
                        placeholder={t('claims.reviewerNotes')}
                        placeholderTextColor={theme.colors.textMuted}
                        style={inputStyle(theme)}
                      />
                      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                        <View style={{ flex: 1 }}>
                          <Button
                            label={t('claims.approve')}
                            onPress={() => onDecide(c, true)}
                            disabled={busyId === c.id}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Button
                            label={t('claims.reject')}
                            variant="secondary"
                            onPress={() => onDecide(c, false)}
                            disabled={busyId === c.id}
                          />
                        </View>
                      </View>
                    </Stack>
                  </Card>
                ))
              )
            ) : tab === 'flags' ? (
              flags.length === 0 ? (
                <Text variant="bodyMuted">{t('flags.empty')}</Text>
              ) : (
                flags.map((f) => (
                  <Card key={f.id}>
                    <Stack gap="sm">
                      <Text variant="headingSm">{pickLocalizedName(f.mosque_name, i18n.language)}</Text>
                      <Text>{t('flags.reason')}: {t(`flags.reasons.${f.reason}`, { defaultValue: f.reason })}</Text>
                      {f.details ? <Text variant="bodyMuted">{t('flags.details')}: {f.details}</Text> : null}
                      <TextInput
                        value={notesById[f.id] ?? ''}
                        onChangeText={(v) => setNotesById((m) => ({ ...m, [f.id]: v }))}
                        placeholder={t('flags.resolverNotes')}
                        placeholderTextColor={theme.colors.textMuted}
                        style={inputStyle(theme)}
                      />
                      <Button
                        label={t('flags.resolve')}
                        onPress={() => onResolve(f, false)}
                        disabled={busyId === f.id}
                      />
                      <Button
                        label={t('flags.resolveAndArchive')}
                        variant="secondary"
                        onPress={() => onResolve(f, true)}
                        disabled={busyId === f.id}
                      />
                    </Stack>
                  </Card>
                ))
              )
            ) : audit.length === 0 ? (
              <Text variant="bodyMuted">{t('audit.empty')}</Text>
            ) : (
              audit.map((a) => (
                <Card key={a.id}>
                  <Stack gap="sm">
                    <Text variant="headingSm">
                      {t(`audit.actions.${a.action}`, { defaultValue: a.action })}
                    </Text>
                    {a.mosque_name ? (
                      <Text variant="bodyMuted">
                        {pickLocalizedName(a.mosque_name, i18n.language)}
                      </Text>
                    ) : null}
                    {a.actor_email ? (
                      <Text variant="bodyMuted">{a.actor_email}</Text>
                    ) : null}
                    <Text variant="bodyMuted">
                      {new Date(a.created_at).toLocaleString(i18n.language)}
                    </Text>
                    {a.details ? (
                      <Text variant="caption">{JSON.stringify(a.details)}</Text>
                    ) : null}
                  </Stack>
                </Card>
              ))
            )}
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}

function inputStyle(theme: ReturnType<typeof useUnistyles>['theme']) {
  return {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    color: theme.colors.text,
    backgroundColor: theme.colors.surface,
  } as const;
}
