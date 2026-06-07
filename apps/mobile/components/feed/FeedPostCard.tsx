import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Card, Stack, Text } from '@tarjiha/ui';

import { pickI18n, timeAgo, type FeedPostListItem } from '@/lib/feed';
import { PostStatusBadge } from './PostStatusBadge';

export function FeedPostCard({ post }: { post: FeedPostListItem }) {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();
  const router = useRouter();

  const title = pickI18n(post.title, i18n.language);
  const body = pickI18n(post.body, i18n.language);
  const category = pickI18n(post.category_name, i18n.language);
  const ago = timeAgo(post.created_at);

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/feed/[postId]', params: { postId: post.id } })}
      accessibilityRole="button"
    >
      <Card>
        <Stack gap="sm">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {category ? (
              <View
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 6,
                  backgroundColor: theme.colors.brandSoft,
                }}
              >
                <Text variant="caption" color="brand" style={{ fontSize: 11 }}>
                  {category}
                </Text>
              </View>
            ) : null}
            <Text variant="caption" style={{ flex: 1, textAlign: 'right' }}>
              {t(ago.key, ago.vars)}
            </Text>
          </View>

          <Text variant="headingSm" numberOfLines={2}>
            {title}
          </Text>

          {body ? (
            <Text variant="bodyMuted" numberOfLines={2}>
              {body}
            </Text>
          ) : null}

          {post.answer_preview ? (
            <View
              style={{
                borderStartWidth: 3,
                borderStartColor: theme.colors.brand,
                paddingStart: 10,
                marginTop: 2,
              }}
            >
              <Text variant="caption" color="brand" style={{ fontWeight: '600', marginBottom: 2 }}>
                {post.sheikh_name}
              </Text>
              <Text variant="bodyMuted" numberOfLines={2} style={{ fontSize: 13 }}>
                {post.answer_preview}
              </Text>
            </View>
          ) : (
            <PostStatusBadge status={post.status} />
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 2 }}>
            <Text variant="caption" color="textMuted">
              {post.author_name}
            </Text>
            {post.comment_count > 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <MaterialIcons name="chat-bubble-outline" size={13} color={theme.colors.textMuted} />
                <Text variant="caption" color="textMuted">
                  {post.comment_count}
                </Text>
              </View>
            ) : null}
          </View>
        </Stack>
      </Card>
    </Pressable>
  );
}
