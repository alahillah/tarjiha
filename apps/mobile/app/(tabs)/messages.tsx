import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Card, Stack, Text } from '@tarjiha/ui';

import { type QaThreadListItem, listMyThreads } from '@/lib/qa';
import { formatDateTime } from '@/lib/datetime';

export default function MessagesScreen() {
  const { t, i18n } = useTranslation('qa');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [threads, setThreads] = useState<QaThreadListItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          const data = await listMyThreads();
          if (!cancelled) setThreads(data);
        } catch {
          if (!cancelled) setThreads([]);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const Row = (it: QaThreadListItem) => (
    <Pressable
      key={it.id}
      onPress={() => router.push({ pathname: '/qa/[threadId]', params: { threadId: it.id } })}
    >
      <Card>
        <Stack gap="xs">
          <Text variant="label">{it.title}</Text>
          <Text variant="caption" color="textMuted">
            {t(`scope.${it.scope}` as const)} · {t(`status.${it.status}` as const)} ·{' '}
            {formatDateTime(it.last_message_at, i18n.language)}
          </Text>
        </Stack>
      </Card>
    </Pressable>
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 32 }}
    >
      <Box paddingX="xl" paddingY="lg" gap="lg">
        <Stack gap="xs">
          <Text variant="displayMd">{t('messages.title')}</Text>
          <Text variant="bodyMuted">{t('messages.subtitle')}</Text>
        </Stack>

        {loading ? (
          <View style={{ paddingVertical: theme.spacing.xl, alignItems: 'center' }}>
            <ActivityIndicator color={theme.colors.brand} />
          </View>
        ) : threads.length === 0 ? (
          <Stack gap="md">
            <Text variant="bodyMuted">{t('messages.empty')}</Text>
            <Button label={t('messages.askCta')} onPress={() => router.push('/sheikh')} />
          </Stack>
        ) : (
          <Stack gap="md">{threads.map(Row)}</Stack>
        )}
      </Box>
    </ScrollView>
  );
}
