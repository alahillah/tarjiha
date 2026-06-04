import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import {
  type QaSheikhInboxItem,
  type QaThreadListItem,
  listMyThreads,
  listSheikhInbox,
} from '@/lib/qa';
import { ConversationRow } from '@/components/qa/ConversationRow';

// A single unified conversation, regardless of whether the current user is the
// asker or the answerer. This lets the Messages tab show everything in one list
// like a normal messaging app.
type Conversation = {
  id: string;
  title: string;
  avatarText: string;
  timestamp: string;
  snippet: string | null;
  isAnswer: boolean;
  attachmentType: string | null;
  status: string;
  unreadCount: number | null;
  role: 'asked' | 'answering';
  accent?: boolean;
};

type Filter = 'all' | 'asked' | 'answering';

function fromAsked(it: QaThreadListItem): Conversation {
  return {
    id: it.id,
    title: it.title,
    avatarText: it.title,
    timestamp: it.last_message_at,
    snippet: it.last_snippet,
    isAnswer: it.last_is_answer,
    attachmentType: it.last_attachment_type,
    status: it.status,
    unreadCount: it.unread_count,
    role: 'asked',
  };
}

function fromAnswering(it: QaSheikhInboxItem, anonLabel: string): Conversation {
  return {
    id: it.id,
    title: it.title,
    avatarText: it.asker_name ?? anonLabel,
    timestamp: it.last_message_at,
    snippet: it.last_snippet,
    isAnswer: it.last_is_answer,
    attachmentType: it.last_attachment_type,
    status: it.status,
    unreadCount: it.unread_count,
    role: 'answering',
    accent: it.is_open_pool,
  };
}

export default function MessagesScreen() {
  const { t } = useTranslation('qa');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [filter, setFilter] = useState<Filter>('all');

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          // Both calls are safe for any user: qa_sheikh_inbox returns [] when
          // the caller isn't a verified sheikh, so non-scholars just see their
          // own questions.
          const [mine, answering] = await Promise.all([
            listMyThreads().catch(() => []),
            listSheikhInbox().catch(() => []),
          ]);
          if (cancelled) return;
          const anon = t('thread.anonymousAsker');
          const merged = [
            ...mine.map(fromAsked),
            ...answering.map((it) => fromAnswering(it, anon)),
          ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
          setConversations(merged);
        } catch {
          if (!cancelled) setConversations([]);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [t]),
  );

  const hasAnswering = useMemo(
    () => conversations.some((c) => c.role === 'answering'),
    [conversations],
  );

  const visible = useMemo(() => {
    if (filter === 'all') return conversations;
    return conversations.filter((c) => c.role === filter);
  }, [conversations, filter]);

  const startNew = () => router.push('/sheikh/directory');

  const Row = (it: Conversation) => (
    <ConversationRow
      key={it.id}
      title={it.title}
      avatarText={it.avatarText}
      timestamp={it.timestamp}
      snippet={it.snippet}
      isAnswer={it.isAnswer}
      attachmentType={it.attachmentType}
      statusLabel={t(`status.${it.status}` as const)}
      accent={it.accent}
      unreadCount={it.unreadCount}
      onPress={() => router.push({ pathname: '/qa/[threadId]', params: { threadId: it.id } })}
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 96 }}
      >
        <Box paddingX="xl" paddingY="lg" gap="lg">
          <Stack gap="xs">
            <Text variant="displayMd">{t('messages.title')}</Text>
          </Stack>

          <Button
            label={t('browseAnswers')}
            variant="secondary"
            onPress={() => router.push('/qa/library')}
          />

          {hasAnswering ? (
            <FilterBar value={filter} onChange={setFilter} t={t} theme={theme} />
          ) : null}

          {loading ? (
            <View style={{ paddingVertical: theme.spacing.xl, alignItems: 'center' }}>
              <ActivityIndicator color={theme.colors.brand} />
            </View>
          ) : visible.length === 0 ? (
            <Stack gap="md">
              <Text variant="bodyMuted">
                {filter === 'answering'
                  ? t('messages.emptyAnswering')
                  : filter === 'asked' || !hasAnswering
                    ? t('messages.empty')
                    : t('messages.emptyFiltered')}
              </Text>
              {filter !== 'answering' ? (
                <Button label={t('messages.newQuestion')} onPress={startNew} />
              ) : null}
            </Stack>
          ) : (
            <Stack gap="xs">{visible.map(Row)}</Stack>
          )}
        </Box>
      </ScrollView>

      {/* New-question FAB — the single entry point for starting a conversation. */}
      <Pressable
        onPress={startNew}
        style={{
          position: 'absolute',
          right: theme.spacing.xl,
          bottom: insets.bottom + theme.spacing.xl,
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: theme.colors.brand,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#000',
          shadowOpacity: 0.2,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 3 },
          elevation: 4,
        }}
      >
        <MaterialIcons name="add-comment" size={26} color={theme.colors.surface} />
      </Pressable>
    </View>
  );
}

function FilterBar({
  value,
  onChange,
  t,
  theme,
}: {
  value: Filter;
  onChange: (f: Filter) => void;
  t: (k: string) => string;
  theme: ReturnType<typeof useUnistyles>['theme'];
}) {
  const options: { key: Filter; label: string }[] = [
    { key: 'all', label: t('messages.filterAll') },
    { key: 'asked', label: t('messages.filterAsked') },
    { key: 'answering', label: t('messages.filterAnswering') },
  ];
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: theme.spacing.xs,
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: theme.radii.xl,
        padding: 4,
      }}
    >
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            style={{
              flex: 1,
              paddingVertical: theme.spacing.sm,
              borderRadius: theme.radii.lg,
              backgroundColor: active ? theme.colors.surface : 'transparent',
              alignItems: 'center',
            }}
          >
            <Text
              variant="caption"
              style={{
                color: active ? theme.colors.text : theme.colors.textMuted,
                fontWeight: active ? '700' : undefined,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
