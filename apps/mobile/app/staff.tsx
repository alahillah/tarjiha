import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Stack as NavStack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import { supabase } from '@/lib/supabase';
import { pickLocalizedName } from '@/lib/mosques';
import {
  pickI18n,
  staffListFeedReports,
  staffModerateFeedContent,
  type StaffFeedReport,
} from '@/lib/feed';
import { EvidenceList } from '@/components/EvidenceList';
import {
  decideClaim,
  getClaimEvidenceSignedUrl,
  getSheikhEvidenceSignedUrl,
  isStaff,
  listAuditEntries,
  listOpenFlags,
  listPendingClaims,
  listPendingSheikhs,
  resolveFlag,
  verifySheikh,
  type AuditEntry,
  type OpenFlag,
  type PendingClaim,
  type PendingSheikh,
} from '@/lib/staff';

type Tab = 'claims' | 'sheikhs' | 'flags' | 'reports' | 'audit';

export default function StaffScreen() {
  const { i18n, t } = useTranslation('staff');
  const { theme } = useUnistyles();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [tab, setTab] = useState<Tab>('claims');
  const [claims, setClaims] = useState<PendingClaim[]>([]);
  const [sheikhs, setSheikhs] = useState<PendingSheikh[]>([]);
  const [flags, setFlags] = useState<OpenFlag[]>([]);
  const [reports, setReports] = useState<StaffFeedReport[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [c, s, f, r, a] = await Promise.all([
      listPendingClaims(),
      listPendingSheikhs(),
      listOpenFlags(),
      staffListFeedReports(),
      listAuditEntries(),
    ]);
    setClaims(c);
    setSheikhs(s);
    setFlags(f);
    setReports(r);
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

  const onVerify = async (sheikh: PendingSheikh, approve: boolean) => {
    setBusyId(sheikh.user_id);
    try {
      await verifySheikh(sheikh.user_id, approve, notesById[sheikh.user_id]);
      Alert.alert(approve ? t('sheikhs.approved') : t('sheikhs.rejected'));
      await refresh();
    } catch (e) {
      Alert.alert(t('sheikhs.error'), String((e as Error)?.message ?? e));
    } finally {
      setBusyId(null);
    }
  };

  const onModerate = async (report: StaffFeedReport, action: 'remove' | 'dismiss') => {
    setBusyId(report.id);
    try {
      await staffModerateFeedContent(
        report.content_type,
        report.content_id,
        action,
        notesById[report.id],
      );
      Alert.alert(action === 'remove' ? t('reports.removed') : t('reports.dismissed'));
      await refresh();
    } catch (e) {
      Alert.alert(t('reports.error'), String((e as Error)?.message ?? e));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('title'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : !allowed ? (
          <Text variant="bodyMuted">{t('notAllowed')}</Text>
        ) : (
          <Stack gap="md">
            <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
              {(['claims', 'sheikhs', 'flags', 'reports', 'audit'] as Tab[]).map((k) => {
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
                      <Text variant="headingSm">
                        {pickLocalizedName(c.mosque_name, i18n.language)}
                      </Text>
                      {c.mosque_city || c.mosque_country ? (
                        <Text variant="bodyMuted">
                          {[c.mosque_city, c.mosque_country].filter(Boolean).join(' · ')}
                        </Text>
                      ) : null}
                      <Text variant="bodyMuted">
                        {t('claims.method')}:{' '}
                        {t(`claims.methods.${c.method}`, { defaultValue: c.method })}
                      </Text>
                      <Text variant="bodyMuted">
                        {c.claimant_email ?? c.claimant_name ?? c.claimant_id}
                      </Text>
                      {c.contact_phone ? (
                        <Text>
                          {t('claims.phone')}: {c.contact_phone}
                        </Text>
                      ) : null}
                      {c.notes ? (
                        <Text>
                          {t('claims.notes')}: {c.notes}
                        </Text>
                      ) : null}
                      {c.evidence_paths?.length ? (
                        <EvidenceList paths={c.evidence_paths} sign={getClaimEvidenceSignedUrl} />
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
            ) : tab === 'sheikhs' ? (
              sheikhs.length === 0 ? (
                <Text variant="bodyMuted">{t('sheikhs.empty')}</Text>
              ) : (
                sheikhs.map((s) => {
                  const spec = pickI18n(s.specialization, i18n.language);
                  return (
                    <Card key={s.user_id}>
                      <Stack gap="sm">
                        <Text variant="headingSm">{s.display_name}</Text>
                        {spec ? <Text variant="bodyMuted">{spec}</Text> : null}
                        {s.country ? (
                          <Text>
                            {t('sheikhs.country')}: {s.country}
                          </Text>
                        ) : null}
                        {s.credentials ? (
                          <Text>
                            {t('sheikhs.credentials')}: {s.credentials}
                          </Text>
                        ) : null}
                        {s.bio ? <Text variant="bodyMuted">{s.bio}</Text> : null}
                        {s.contact_email ? (
                          <Text>
                            {t('sheikhs.email')}: {s.contact_email}
                          </Text>
                        ) : null}
                        {s.contact_phone ? (
                          <Text>
                            {t('sheikhs.phone')}: {s.contact_phone}
                          </Text>
                        ) : null}
                        {s.account_email ? <Text variant="caption">{s.account_email}</Text> : null}
                        {s.evidence_paths?.length ? (
                          <EvidenceList
                            paths={s.evidence_paths}
                            sign={getSheikhEvidenceSignedUrl}
                          />
                        ) : null}
                        <TextInput
                          value={notesById[s.user_id] ?? ''}
                          onChangeText={(v) => setNotesById((m) => ({ ...m, [s.user_id]: v }))}
                          placeholder={t('sheikhs.reviewerNotes')}
                          placeholderTextColor={theme.colors.textMuted}
                          style={inputStyle(theme)}
                        />
                        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                          <View style={{ flex: 1 }}>
                            <Button
                              label={t('sheikhs.approve')}
                              onPress={() => onVerify(s, true)}
                              disabled={busyId === s.user_id}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Button
                              label={t('sheikhs.reject')}
                              variant="secondary"
                              onPress={() => onVerify(s, false)}
                              disabled={busyId === s.user_id}
                            />
                          </View>
                        </View>
                      </Stack>
                    </Card>
                  );
                })
              )
            ) : tab === 'flags' ? (
              flags.length === 0 ? (
                <Text variant="bodyMuted">{t('flags.empty')}</Text>
              ) : (
                flags.map((f) => (
                  <Card key={f.id}>
                    <Stack gap="sm">
                      <Text variant="headingSm">
                        {pickLocalizedName(f.mosque_name, i18n.language)}
                      </Text>
                      <Text>
                        {t('flags.reason')}:{' '}
                        {t(`flags.reasons.${f.reason}`, { defaultValue: f.reason })}
                      </Text>
                      {f.details ? (
                        <Text variant="bodyMuted">
                          {t('flags.details')}: {f.details}
                        </Text>
                      ) : null}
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
            ) : tab === 'reports' ? (
              reports.length === 0 ? (
                <Text variant="bodyMuted">{t('reports.empty')}</Text>
              ) : (
                reports.map((r) => (
                  <Card key={r.id}>
                    <Stack gap="sm">
                      <Text variant="caption" color="textMuted">
                        {t(`reports.types.${r.content_type}`)} ·{' '}
                        {t(`reports.reasons.${r.reason}`, { defaultValue: r.reason })}
                      </Text>
                      {r.content_excerpt ? <Text variant="body">“{r.content_excerpt}”</Text> : null}
                      {r.content_author_name ? (
                        <Text variant="bodyMuted">
                          {t('reports.by')}: {r.content_author_name}
                        </Text>
                      ) : null}
                      {r.details ? <Text variant="caption">{r.details}</Text> : null}
                      {r.post_id ? (
                        <Button
                          label={t('reports.view')}
                          variant="secondary"
                          onPress={() =>
                            router.push({
                              pathname: '/feed/[postId]',
                              params: { postId: r.post_id as string, anchor: r.content_id },
                            })
                          }
                        />
                      ) : null}
                      <TextInput
                        value={notesById[r.id] ?? ''}
                        onChangeText={(v) => setNotesById((m) => ({ ...m, [r.id]: v }))}
                        placeholder={t('reports.reviewerNotes')}
                        placeholderTextColor={theme.colors.textMuted}
                        style={inputStyle(theme)}
                      />
                      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                        <View style={{ flex: 1 }}>
                          <Button
                            label={t('reports.remove')}
                            onPress={() => onModerate(r, 'remove')}
                            disabled={busyId === r.id}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Button
                            label={t('reports.dismiss')}
                            variant="secondary"
                            onPress={() => onModerate(r, 'dismiss')}
                            disabled={busyId === r.id}
                          />
                        </View>
                      </View>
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
                    {a.actor_email ? <Text variant="bodyMuted">{a.actor_email}</Text> : null}
                    <Text variant="bodyMuted">
                      {new Date(a.created_at).toLocaleString(i18n.language)}
                    </Text>
                    {a.details ? <Text variant="caption">{JSON.stringify(a.details)}</Text> : null}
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
