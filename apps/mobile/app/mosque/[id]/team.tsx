import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Stack as NavStack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import {
  type MosqueInvite,
  type MosqueRole,
  type MyPermissions,
  type TeamMember,
  can,
  getMyMosquePermissions,
  inviteTeamMember,
  listMosqueInvites,
  listMosqueTeam,
  removeTeamMember,
  revokeTeamInvite,
  updateTeamRole,
} from '@/lib/permissions';
import { ProGate } from '@/components/pro-gate';

const ROLES: MosqueRole[] = ['admin', 'moderator', 'muezzin', 'content_editor'];

export default function TeamScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();

  const [loading, setLoading] = useState(true);
  const [perms, setPerms] = useState<MyPermissions | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invites, setInvites] = useState<MosqueInvite[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<MosqueRole>('moderator');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!id) return;
    const [p, mem, inv] = await Promise.all([
      getMyMosquePermissions(id),
      listMosqueTeam(id),
      listMosqueInvites(id).catch(() => [] as MosqueInvite[]),
    ]);
    setPerms(p);
    setMembers(mem);
    setInvites(inv);
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await refresh();
      } catch (e) {
        if (!cancelled) Alert.alert(String((e as Error)?.message ?? e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const handleInvite = async () => {
    if (!id || !email.trim()) return;
    setBusy(true);
    try {
      await inviteTeamMember(id, email.trim(), role);
      setEmail('');
      await refresh();
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (inviteId: string) => {
    try {
      await revokeTeamInvite(inviteId);
      await refresh();
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    }
  };

  const handleRoleChange = async (userId: string, next: MosqueRole) => {
    if (!id) return;
    try {
      await updateTeamRole(id, userId, next);
      await refresh();
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    }
  };

  const handleRemove = async (userId: string) => {
    if (!id) return;
    const ok = await confirm(t('team.removeConfirm'));
    if (!ok) return;
    try {
      await removeTeamMember(id, userId);
      await refresh();
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    }
  };

  const canInvite = can(perms, 'team.invite');
  const canRole = can(perms, 'team.role');
  const canRemove = can(perms, 'team.remove');
  const canRead = can(perms, 'team.read');

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('team.title'), headerShown: true }} />
      <ProGate mosqueId={id} feature="team">
      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : !canRead ? (
          <Text variant="bodyMuted">{t('team.permissionDenied')}</Text>
        ) : (
          <Stack gap="lg">
            <Text variant="bodyMuted">{t('team.subtitle')}</Text>

            {canInvite ? (
              <Card>
                <Stack gap="sm">
                  <Text variant="headingSm">{t('team.invite')}</Text>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder={t('team.inviteEmail')}
                    placeholderTextColor={theme.colors.textMuted}
                    style={inputStyle(theme)}
                  />
                  <Text variant="caption">{t('team.inviteRole')}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
                    {ROLES.map((r) => (
                      <Pressable
                        key={r}
                        onPress={() => setRole(r)}
                        style={{
                          paddingHorizontal: theme.spacing.md,
                          paddingVertical: theme.spacing.sm,
                          borderRadius: theme.radii.md,
                          borderWidth: 1,
                          borderColor: role === r ? theme.colors.brand : theme.colors.border,
                          backgroundColor: role === r ? theme.colors.brand : 'transparent',
                        }}
                      >
                        <Text
                          variant="label"
                          style={{ color: role === r ? theme.colors.textOnBrand : theme.colors.text }}
                        >
                          {t(`team.roles.${r}` as const)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <Button
                    label={busy ? t('team.sending') : t('team.send')}
                    onPress={handleInvite}
                    disabled={busy || !email.trim()}
                  />
                </Stack>
              </Card>
            ) : null}

            <Stack gap="sm">
              <Text variant="headingSm">{t('team.members')}</Text>
              {members.length === 0 ? (
                <Text variant="bodyMuted">{t('team.noMembers')}</Text>
              ) : (
                members.map((m) => (
                  <Card key={m.user_id}>
                    <Stack gap="xs">
                      <Text>{m.display_name ?? m.user_id.slice(0, 8)}</Text>
                      <Text variant="caption">{t(`team.roles.${m.role}` as const)}</Text>
                      {m.accepted_at ? null : <Text variant="caption">{t('team.pending')}</Text>}
                      {(canRole || canRemove) && m.role !== 'owner' ? (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginTop: theme.spacing.xs }}>
                          {canRole
                            ? ROLES.filter((r) => r !== m.role).map((r) => (
                                <Pressable
                                  key={r}
                                  onPress={() => handleRoleChange(m.user_id, r)}
                                  style={pillStyle(theme)}
                                >
                                  <Text variant="caption">→ {t(`team.roles.${r}` as const)}</Text>
                                </Pressable>
                              ))
                            : null}
                          {canRemove ? (
                            <Pressable onPress={() => handleRemove(m.user_id)} style={pillStyle(theme, true)}>
                              <Text variant="caption" style={{ color: theme.colors.danger }}>
                                {t('team.remove')}
                              </Text>
                            </Pressable>
                          ) : null}
                        </View>
                      ) : null}
                    </Stack>
                  </Card>
                ))
              )}
            </Stack>

            <Stack gap="sm">
              <Text variant="headingSm">{t('team.pendingInvites')}</Text>
              {invites.length === 0 ? (
                <Text variant="bodyMuted">{t('team.noInvites')}</Text>
              ) : (
                invites.map((inv) => (
                  <Card key={inv.id}>
                    <Stack gap="xs">
                      <Text>{inv.email}</Text>
                      <Text variant="caption">{t(`team.roles.${inv.role}` as const)}</Text>
                      {canInvite ? (
                        <Pressable onPress={() => handleRevoke(inv.id)} style={pillStyle(theme, true)}>
                          <Text variant="caption" style={{ color: theme.colors.danger }}>
                            {t('team.revoke')}
                          </Text>
                        </Pressable>
                      ) : null}
                    </Stack>
                  </Card>
                ))
              )}
            </Stack>
          </Stack>
        )}
      </ScrollView>
      </ProGate>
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

function pillStyle(theme: ReturnType<typeof useUnistyles>['theme'], danger = false) {
  return {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: danger ? theme.colors.danger : theme.colors.border,
  } as const;
}

function confirm(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(message, undefined, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: 'OK', style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}
