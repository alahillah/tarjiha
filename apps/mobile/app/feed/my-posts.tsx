import { FlatList, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Card, Stack, Text } from '@tarjiha/ui';

import { useMyFeedPosts } from '@/hooks/use-feed';
import { PostStatusBadge } from '@/components/feed/PostStatusBadge';
import { pickI18n, timeAgo, type MyFeedPost } from '@/lib/feed';

function PostRow({ post }: { post: MyFeedPost }) {
  const { t, i18n } = useTranslation('feed');
  const router = useRouter();
  const title = pickI18n(post.title, i18n.language);
  const ago = timeAgo(post.created_at);

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/feed/[postId]', params: { postId: post.id } })}
      accessibilityRole="button"
    >
      <Card>
        <Stack gap="sm">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <PostStatusBadge status={post.status} />
            <Text variant="caption" style={{ flex: 1, textAlign: 'right' }}>
              {t(ago.key, ago.vars)}
            </Text>
          </View>
          <Text variant="headingSm" numberOfLines={2}>{title}</Text>
          {post.sheikh_name ? (
            <Text variant="caption" color="textMuted">
              {post.sheikh_name}
            </Text>
          ) : null}
          {post.answer_preview ? (
            <Text variant="bodyMuted" numberOfLines={1} style={{ fontSize: 13 }}>
              {post.answer_preview}
            </Text>
          ) : null}
        </Stack>
      </Card>
    </Pressable>
  );
}

export default function MyPostsScreen() {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const { posts, isLoading, refresh } = useMyFeedPosts();

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PostRow post={item} />}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingTop: 12, paddingBottom: insets.bottom + 32 }}
        refreshing={isLoading}
        onRefresh={refresh}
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
