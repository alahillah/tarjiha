import { useCallback, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Box, Text } from '@tarjiha/ui';

import { useFeedPosts, useFeedCategories } from '@/hooks/use-feed';
import { FeedPostCard } from '@/components/feed/FeedPostCard';
import { FeedCategoryFilter } from '@/components/feed/FeedCategoryFilter';

export default function FeedScreen() {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [categoryId, setCategoryId] = useState<string | null>(null);
  const { categories } = useFeedCategories();
  const { posts, isLoading, loadMore, refresh } = useFeedPosts(categoryId);

  const onCategoryChange = useCallback((id: string | null) => {
    setCategoryId(id);
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Box
        paddingX="xl"
        paddingY="md"
        style={{
          paddingTop: insets.top + 8,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Text variant="displayMd" style={{ flex: 1, marginRight: 12 }}>{t('title')}</Text>
        <Pressable
          onPress={() => router.push('/feed/ask')}
          accessibilityRole="button"
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: theme.colors.brand,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MaterialIcons name="add" size={22} color="#fff" />
        </Pressable>
      </Box>

      <FeedCategoryFilter
        categories={categories}
        selected={categoryId}
        onSelect={onCategoryChange}
      />

      <FlatList
        style={{ flex: 1 }}
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <FeedPostCard post={item} />}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingBottom: 32, flexGrow: 1 }}
        refreshing={isLoading}
        onRefresh={refresh}
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={
          !isLoading ? (
            <Box padding="xl" style={{ alignItems: 'center' }}>
              <Text variant="bodyMuted">{t('empty')}</Text>
            </Box>
          ) : null
        }
      />
    </View>
  );
}
