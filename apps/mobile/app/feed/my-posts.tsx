import { FlatList, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { useMyFeedPosts } from '@/hooks/use-feed';
import { MyPostCard } from '@/components/feed/MyPostCard';
import { FeedListSkeleton } from '@/components/feed/FeedListSkeleton';
import { FeedEmptyState } from '@/components/feed/FeedEmptyState';

export default function MyPostsScreen() {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { posts, isLoading, refresh } = useMyFeedPosts();

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Stack.Screen options={{ title: t('myQuestions') }} />
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <MyPostCard post={item} />}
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
              icon="help-outline"
              title={t('emptyMineTitle')}
              subtitle={t('emptyMineSubtitle')}
              ctaLabel={t('askQuestion')}
              onPressCta={() => router.push('/feed/ask')}
            />
          )
        }
      />
    </View>
  );
}
