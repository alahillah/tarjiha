import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from 'react-native';
import { Stack as NavStack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Card, Stack, Text } from '@tarjiha/ui';

import { type QaMosqueInboxItem, listMosqueInbox } from '@/lib/qa';
import { ProGate } from '@/components/pro-gate';
import { formatDateTime } from '@/lib/datetime';

export default function ImamInboxScreen() {
  const { id: mosqueId } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation('qa');
  const { theme } = useUnistyles();

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('inbox.mosqueTitle'), headerShown: true }} />
      <ProGate mosqueId={mosqueId} feature="questions">
        <Inner mosqueId={mosqueId} />
      </ProGate>
    </View>
  );
}

function Inner({ mosqueId }: { mosqueId: string }) {
  const { t, i18n } = useTranslation('qa');
  const { theme } = useUnistyles();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<QaMosqueInboxItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          setItems(await listMosqueInbox(mosqueId));
        } catch (e) {
          if (!cancelled) Alert.alert(String((e as Error)?.message ?? e));
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [mosqueId]),
  );

  if (loading) {
    return (
      <View style={{ padding: theme.spacing.xl, alignItems: 'center' }}>
        <ActivityIndicator color={theme.colors.brand} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.md }}>
      {items.length === 0 ? (
        <Text variant="bodyMuted">{t('inbox.empty')}</Text>
      ) : (
        items.map((it) => (
          <Pressable
            key={it.id}
            onPress={() =>
              router.push({ pathname: '/qa/[threadId]', params: { threadId: it.id } })
            }
          >
            <Card>
              <Stack gap="xs">
                <Text variant="label">{it.title}</Text>
                <Text variant="caption">
                  {t('inbox.from')}: {it.asker_name ?? t('thread.anonymousAsker')} ·{' '}
                  {t(`status.${it.status}` as const)}
                </Text>
                <Text variant="caption">
                  {formatDateTime(it.last_message_at, i18n.language)}
                </Text>
              </Stack>
            </Card>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}
