import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from 'react-native';
import { Stack as NavStack, router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Card, Stack, Text } from '@tarjiha/ui';

import { type QaSheikhInboxItem, listSheikhInbox } from '@/lib/qa';
import { formatDateTime } from '@/lib/datetime';

export default function SheikhInboxScreen() {
  const { t, i18n } = useTranslation('qa');
  const { theme } = useUnistyles();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<QaSheikhInboxItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          setItems(await listSheikhInbox());
        } catch (e) {
          if (!cancelled) Alert.alert(String((e as Error)?.message ?? e));
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const assigned = items.filter((it) => !it.is_open_pool);
  const open = items.filter((it) => it.is_open_pool);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={theme.colors.brand} />
      </View>
    );
  }

  const Row = (it: QaSheikhInboxItem) => (
    <Pressable
      key={it.id}
      onPress={() => router.push({ pathname: '/qa/[threadId]', params: { threadId: it.id } })}
    >
      <Card>
        <Stack gap="xs">
          <Text variant="label">{it.title}</Text>
          <Text variant="caption">
            {it.asker_name ?? t('thread.anonymousAsker')} ·{' '}
            {t(`status.${it.status}` as const)} ·{' '}
            {formatDateTime(it.last_message_at, i18n.language)}
          </Text>
        </Stack>
      </Card>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('inbox.sheikhTitle'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.lg }}>
        {items.length === 0 ? (
          <Text variant="bodyMuted">{t('inbox.empty')}</Text>
        ) : (
          <Stack gap="lg">
            {assigned.length > 0 ? (
              <Stack gap="sm">
                <Text variant="headingSm">{t('inbox.assignedToMe')}</Text>
                {assigned.map(Row)}
              </Stack>
            ) : null}
            {open.length > 0 ? (
              <Stack gap="sm">
                <Text variant="headingSm">{t('inbox.openPool')}</Text>
                {open.map(Row)}
              </Stack>
            ) : null}
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}
