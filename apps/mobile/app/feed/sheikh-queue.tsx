import { useCallback } from 'react';
import { FlatList, I18nManager, Pressable, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Card, Text } from '@tarjiha/ui';

import { useSheikhQueue } from '@/hooks/use-feed';
import { Avatar } from '@/components/ui/Avatar';
import { FeedListSkeleton } from '@/components/feed/FeedListSkeleton';
import { FeedEmptyState } from '@/components/feed/FeedEmptyState';
import { pickI18n, timeAgo, type SheikhQueueItem } from '@/lib/feed';

function QueueRow({ post }: { post: SheikhQueueItem }) {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();
  const router = useRouter();

  const title = pickI18n(post.title, i18n.language);
  const body = pickI18n(post.body, i18n.language);
  const category = pickI18n(post.category_name, i18n.language);
  const ago = timeAgo(post.created_at);

  const open = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push({ pathname: '/feed/[postId]', params: { postId: post.id } });
  }, [router, post.id]);

  return (
    <Pressable onPress={open} accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.97 : 1 })}>
      <Card elevation="low">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Avatar name={post.author_name} size={38} />
          <View style={{ flex: 1 }}>
            <Text variant="label" numberOfLines={1}>
              {post.author_name}
            </Text>
            <Text variant="caption" color="textMuted" style={{ fontSize: 12 }}>
              {t(ago.key, ago.vars)}
            </Text>
          </View>
          {!post.assigned_sheikh_id ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: theme.radii.pill,
                backgroundColor: `${theme.colors.warning}22`,
              }}
            >
              <MaterialIcons name="groups" size={13} color={theme.colors.warning} />
              <Text variant="caption" style={{ color: theme.colors.warning, fontSize: 11, fontWeight: '700' }}>
                {t('sheikh.pool')}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={{ marginTop: 12, gap: 4 }}>
          {category ? (
            <Text variant="caption" color="brand" style={{ fontWeight: '700' }}>
              {category}
            </Text>
          ) : null}
          <Text variant="headingSm" numberOfLines={2}>
            {title}
          </Text>
          {body ? (
            <Text variant="bodyMuted" numberOfLines={2} style={{ fontSize: 14 }}>
              {body}
            </Text>
          ) : null}
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 6,
            marginTop: 12,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
          }}
        >
          <Text variant="caption" color="brand" style={{ fontWeight: '700' }}>
            {t('sheikh.answerQuestion')}
          </Text>
          <MaterialIcons
            name={I18nManager.isRTL ? 'arrow-back' : 'arrow-forward'}
            size={16}
            color={theme.colors.brand}
          />
        </View>
      </Card>
    </Pressable>
  );
}

export default function SheikhQueueScreen() {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const { posts, isLoading, refresh } = useSheikhQueue();

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Stack.Screen options={{ title: t('sheikh.queue') }} />
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <QueueRow post={item} />}
        contentContainerStyle={{
          paddingHorizontal: 16,
          gap: 10,
          paddingTop: 12,
          paddingBottom: insets.bottom + 32,
          flexGrow: 1,
        }}
        refreshing={isLoading && posts.length > 0}
        onRefresh={refresh}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          isLoading ? (
            <View style={{ paddingTop: 8 }}>
              <FeedListSkeleton />
            </View>
          ) : (
            <FeedEmptyState
              icon="task-alt"
              title={t('sheikh.queueEmpty')}
              subtitle={t('sheikh.queueEmptyHint')}
            />
          )
        }
      />
    </View>
  );
}
