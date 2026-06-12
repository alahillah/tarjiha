import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';
import { Stack as NavStack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import { type MyInvite, acceptTeamInvite, declineTeamInvite, listMyTeamInvites } from '@/lib/permissions';

export default function InvitesScreen() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [invites, setInvites] = useState<MyInvite[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const data = await listMyTeamInvites();
    setInvites(data);
  }, []);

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

  const handleAccept = async (invite: MyInvite) => {
    setBusy(invite.id);
    try {
      await acceptTeamInvite(invite.id);
      await refresh();
      router.push({ pathname: '/mosque/[id]', params: { id: invite.mosque_id } });
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setBusy(null);
    }
  };

  const handleDecline = (invite: MyInvite) => {
    Alert.alert(t('team.declineConfirmTitle'), t('team.declineConfirmBody'), [
      { text: t('team.cancel'), style: 'cancel' },
      {
        text: t('team.decline'),
        style: 'destructive',
        onPress: async () => {
          setBusy(invite.id);
          try {
            await declineTeamInvite(invite.id);
            await refresh();
          } catch (e) {
            Alert.alert(String((e as Error)?.message ?? e));
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('team.myInvites'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : invites.length === 0 ? (
          <Text variant="bodyMuted">{t('team.noMyInvites')}</Text>
        ) : (
          <Stack gap="sm">
            {invites.map((inv) => (
              <Card key={inv.id}>
                <Stack gap="xs">
                  <Text variant="headingSm">{inv.mosque_name || '—'}</Text>
                  <Text variant="caption">{t(`team.roles.${inv.role}` as const)}</Text>
                  <Button
                    label={busy === inv.id ? t('team.sending') : t('team.accept')}
                    onPress={() => handleAccept(inv)}
                    disabled={busy === inv.id}
                  />
                  <Button
                    variant="secondary"
                    label={t('team.decline')}
                    onPress={() => handleDecline(inv)}
                    disabled={busy === inv.id}
                  />
                </Stack>
              </Card>
            ))}
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}
