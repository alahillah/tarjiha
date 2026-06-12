import { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Text } from '@tarjiha/ui';

import { useNotificationThreads } from '@/hooks/use-inbox';
import { Skeleton } from '@/components/ui/Skeleton';
import { FeedEmptyState } from '@/components/feed/FeedEmptyState';
import { pickI18n, timeAgo } from '@/lib/feed';
import type { NotificationThread } from '@/lib/inbox';

/**
 * The notification inbox — a WhatsApp-style chat list where every question is
 * one thread with an unread pill. Tapping opens the post at the first unread
 * node; nothing is marked read here. Receipts happen on the detail screen,
 * only for items the user actually scrolls into view (useThreadReadReceipts).
 */
export default function InboxScreen() {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();
  const router = useRouter();
  const { threads, isLoading, refreshing, hasMore, hasUnread, loadMore, refresh, markAllRead } =
    useNotificationThreads();

  const openThread = useCallback(
    (thread: NotificationThread) => {
      router.push({
        pathname: '/feed/[postId]',
        params: thread.first_unread_anchor
          ? { postId: thread.post_id, anchor: thread.first_unread_anchor }
          : { postId: thread.post_id },
      });
    },
    [router],
  );

  const renderItem = useCallback(
    ({ item }: { item: NotificationThread }) => {
      const unread = item.unread_count > 0;
      const ago = timeAgo(item.latest_created_at);
      return (
        <Pressable
          onPress={() => openThread(item)}
          accessibilityRole="button"
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingHorizontal: 16,
            paddingVertical: 14,
            backgroundColor: pressed ? theme.colors.surfaceMuted : 'transparent',
          })}
        >
          <View style={{ flex: 1, gap: 3 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text
                variant="body"
                numberOfLines={1}
                style={{ flex: 1, fontWeight: unread ? '700' : '500' }}
              >
                {pickI18n(item.post_title, i18n.language)}
              </Text>
              <Text variant="caption" color={unread ? 'brand' : 'textMuted'}>
                {t(ago.key, ago.vars)}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text
                variant="caption"
                color={unread ? 'text' : 'textMuted'}
                numberOfLines={1}
                style={{ flex: 1 }}
              >
                {pickI18n(item.latest_title, i18n.language)}
              </Text>
              {unread ? (
                <View
                  style={{
                    minWidth: 20,
                    height: 20,
                    borderRadius: 10,
                    paddingHorizontal: 5,
                    backgroundColor: theme.colors.brand,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>
                    {item.unread_count > 99 ? '99+' : String(item.unread_count)}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>
      );
    },
    [openThread, theme, t, i18n.language],
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Stack.Screen
        options={{
          title: t('inbox.title'),
          headerRight: hasUnread
            ? () => (
                <Pressable onPress={() => void markAllRead()} hitSlop={10} accessibilityRole="button">
                  <Text variant="caption" color="brand" style={{ fontWeight: '700' }}>
                    {t('inbox.markAllRead')}
                  </Text>
                </Pressable>
              )
            : undefined,
        }}
      />

      {isLoading ? (
        <View style={{ padding: 20, gap: 16 }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={{ gap: 6 }}>
              <Skeleton width="80%" height={18} />
              <Skeleton width="55%" height={14} />
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          data={threads}
          keyExtractor={(item) => item.post_id}
          renderItem={renderItem}
          ItemSeparatorComponent={() => (
            <View style={{ height: 1, backgroundColor: theme.colors.border, marginStart: 20 }} />
          )}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={theme.colors.brand}
              colors={[theme.colors.brand]}
            />
          }
          onEndReached={hasMore ? () => void loadMore() : undefined}
          onEndReachedThreshold={0.4}
          contentContainerStyle={threads.length === 0 ? { flex: 1, justifyContent: 'center' } : undefined}
          ListEmptyComponent={
            <FeedEmptyState
              icon="notifications-none"
              title={t('inbox.emptyTitle')}
              subtitle={t('inbox.emptySubtitle')}
            />
          }
        />
      )}
    </View>
  );
}
