import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';
import { Stack as NavStack, router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Stack, Text } from '@tarjiha/ui';

import { type QaSheikhInboxItem, listSheikhInbox } from '@/lib/qa';
import { ConversationRow } from '@/components/qa/ConversationRow';

export default function SheikhInboxScreen() {
  const { t } = useTranslation('qa');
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
    <ConversationRow
      key={it.id}
      title={it.title}
      avatarText={it.asker_name ?? t('thread.anonymousAsker')}
      timestamp={it.last_message_at}
      snippet={it.last_snippet}
      isAnswer={it.last_is_answer}
      attachmentType={it.last_attachment_type}
      statusLabel={t(`status.${it.status}` as const)}
      accent={it.is_open_pool}
      unreadCount={it.unread_count}
      onPress={() =>
        router.push({ pathname: '/qa/[threadId]', params: { threadId: it.id } })
      }
    />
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
              <Stack gap="xs">
                <Text variant="headingSm">{t('inbox.assignedToMe')}</Text>
                {assigned.map(Row)}
              </Stack>
            ) : null}
            {open.length > 0 ? (
              <Stack gap="xs">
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
