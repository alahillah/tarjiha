import { useCallback, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Text } from '@tarjiha/ui';

import {
  useFeedPosts,
  useFeedCategories,
  useMyFeedPosts,
  useSheikhProfile,
} from '@/hooks/use-feed';
import { FeedPostCard } from '@/components/feed/FeedPostCard';
import { MyPostCard } from '@/components/feed/MyPostCard';
import { FeedCategoryFilter } from '@/components/feed/FeedCategoryFilter';
import { FeedListSkeleton } from '@/components/feed/FeedListSkeleton';
import { FeedEmptyState } from '@/components/feed/FeedEmptyState';

type Segment = 'all' | 'mine';

export default function FeedScreen() {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [segment, setSegment] = useState<Segment>('all');
  const [categoryId, setCategoryId] = useState<string | null>(null);

  const { categories } = useFeedCategories();
  const { posts, isLoading: allLoading, loadMore, refresh: refreshAll } = useFeedPosts(categoryId);
  const { posts: myPosts, isLoading: mineLoading, refresh: refreshMine } = useMyFeedPosts();
  const { isSheikh, profile } = useSheikhProfile();

  const pendingForSheikh = isSheikh ? (profile?.pending_questions_count ?? 0) : 0;
  const isAll = segment === 'all';

  const goAsk = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push('/feed/ask');
  }, [router]);

  const goSearch = useCallback(() => {
    router.push('/feed/search');
  }, [router]);

  const selectSegment = useCallback((next: Segment) => {
    Haptics.selectionAsync().catch(() => {});
    setSegment(next);
  }, []);

  const listHeader = (
    <View style={{ gap: 12, paddingBottom: 12 }}>
      {pendingForSheikh > 0 ? (
        <Pressable
          onPress={() => router.push('/feed/sheikh-queue')}
          accessibilityRole="button"
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            marginHorizontal: 16,
            padding: 14,
            borderRadius: theme.radii.lg,
            backgroundColor: theme.colors.brand,
            opacity: pressed ? 0.92 : 1,
          })}
        >
          <MaterialIcons name="inbox" size={22} color={theme.colors.textOnBrand} />
          <Text
            variant="body"
            style={{ flex: 1, color: theme.colors.textOnBrand, fontWeight: '700' }}
          >
            {t('banner.sheikhQueue', { count: pendingForSheikh })}
          </Text>
          <MaterialIcons name="chevron-right" size={22} color={theme.colors.textOnBrand} />
        </Pressable>
      ) : null}

      {isAll ? (
        <FeedCategoryFilter
          categories={categories}
          selected={categoryId}
          onSelect={setCategoryId}
        />
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      {/* Header */}
      <View
        style={{
          paddingTop: insets.top + 8,
          paddingHorizontal: 16,
          paddingBottom: 12,
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text variant="displayMd">{t('title')}</Text>
          <Text variant="bodyMuted" style={{ marginTop: 2 }}>
            {t('subtitle')}
          </Text>
        </View>
        <Pressable
          onPress={goSearch}
          accessibilityRole="button"
          accessibilityLabel={t('search.title')}
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: theme.colors.surfaceMuted,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.9 : 1,
          })}
        >
          <MaterialIcons name="search" size={24} color={theme.colors.text} />
        </Pressable>
        <Pressable
          onPress={goAsk}
          accessibilityRole="button"
          accessibilityLabel={t('askQuestion')}
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: theme.colors.brand,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: theme.colors.brand,
            shadowOpacity: 0.3,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 3 },
            elevation: 3,
            opacity: pressed ? 0.9 : 1,
          })}
        >
          <MaterialIcons name="add" size={26} color={theme.colors.textOnBrand} />
        </Pressable>
      </View>

      {/* Segmented control */}
      <View
        style={{
          flexDirection: 'row',
          marginHorizontal: 16,
          marginBottom: 8,
          padding: 4,
          borderRadius: theme.radii.pill,
          backgroundColor: theme.colors.surfaceMuted,
        }}
      >
        {(['all', 'mine'] as Segment[]).map((seg) => {
          const active = seg === segment;
          return (
            <Pressable
              key={seg}
              onPress={() => selectSegment(seg)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={{
                flex: 1,
                paddingVertical: 8,
                borderRadius: theme.radii.pill,
                alignItems: 'center',
                backgroundColor: active ? theme.colors.surface : 'transparent',
                ...(active
                  ? {
                      shadowColor: '#000',
                      shadowOpacity: 0.08,
                      shadowRadius: 4,
                      shadowOffset: { width: 0, height: 1 },
                      elevation: 1,
                    }
                  : {}),
              }}
            >
              <Text
                variant="caption"
                style={{
                  fontSize: 14,
                  fontWeight: active ? '700' : '500',
                  color: active ? theme.colors.text : theme.colors.textMuted,
                }}
              >
                {t(`segments.${seg}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* List */}
      {isAll ? (
        <FlatList
          key="all"
          data={posts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <FeedPostCard post={item} />}
          ListHeaderComponent={listHeader}
          contentContainerStyle={{
            paddingHorizontal: 16,
            gap: 10,
            paddingBottom: insets.bottom + 32,
            flexGrow: 1,
          }}
          refreshing={allLoading && posts.length > 0}
          onRefresh={refreshAll}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            allLoading ? (
              <FeedListSkeleton />
            ) : (
              <FeedEmptyState
                icon="forum"
                title={t('emptyTitle')}
                subtitle={t('emptySubtitle')}
                ctaLabel={t('askQuestion')}
                onPressCta={goAsk}
              />
            )
          }
        />
      ) : (
        <FlatList
          key="mine"
          data={myPosts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <MyPostCard post={item} />}
          ListHeaderComponent={listHeader}
          contentContainerStyle={{
            paddingHorizontal: 16,
            gap: 10,
            paddingBottom: insets.bottom + 32,
            flexGrow: 1,
          }}
          refreshing={mineLoading && myPosts.length > 0}
          onRefresh={refreshMine}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            mineLoading ? (
              <FeedListSkeleton />
            ) : (
              <FeedEmptyState
                icon="help-outline"
                title={t('emptyMineTitle')}
                subtitle={t('emptyMineSubtitle')}
                ctaLabel={t('askQuestion')}
                onPressCta={goAsk}
              />
            )
          }
        />
      )}
    </View>
  );
}
