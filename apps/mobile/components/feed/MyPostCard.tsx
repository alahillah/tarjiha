import { useCallback } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Card, Text } from '@tarjiha/ui';

import { Avatar } from '@/components/ui/Avatar';
import { pickI18n, timeAgo, type MyFeedPost } from '@/lib/feed';
import { PostStatusBadge } from './PostStatusBadge';

/** A question authored by the current user — surfaces status front and center. */
export function MyPostCard({ post }: { post: MyFeedPost }) {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();
  const router = useRouter();

  const title = pickI18n(post.title, i18n.language);
  const category = pickI18n(post.category_name, i18n.language);
  const ago = timeAgo(post.created_at);
  const isAnswered = post.status !== 'pending_sheikh';

  const open = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push({ pathname: '/feed/[postId]', params: { postId: post.id } });
  }, [router, post.id]);

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      style={({ pressed }) => ({ opacity: pressed ? 0.97 : 1 })}
    >
      <Card elevation="low">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <PostStatusBadge status={post.status} size="sm" />
          {category ? (
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: theme.radii.pill,
                backgroundColor: theme.colors.brandSoft,
              }}
            >
              <Text variant="caption" color="brand" style={{ fontSize: 11, fontWeight: '700' }}>
                {category}
              </Text>
            </View>
          ) : null}
          <View style={{ flex: 1 }} />
          <Text variant="caption" color="textMuted" style={{ fontSize: 12 }}>
            {t(ago.key, ago.vars)}
          </Text>
        </View>

        <Text variant="headingSm" numberOfLines={2} style={{ marginTop: 10 }}>
          {title}
        </Text>

        {isAnswered ? (
          <View
            style={{
              marginTop: 10,
              borderRadius: theme.radii.md,
              backgroundColor: theme.colors.brandSoft,
              paddingVertical: 10,
              paddingHorizontal: 12,
              gap: 6,
              borderStartWidth: 3,
              borderStartColor: theme.colors.brand,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Avatar name={post.sheikh_name} size={22} variant="sheikh" />
              <Text
                variant="caption"
                color="brand"
                numberOfLines={1}
                style={{ fontWeight: '700', flex: 1 }}
              >
                {post.sheikh_name}
              </Text>
            </View>
            {post.answer_preview ? (
              <Text variant="bodyMuted" numberOfLines={2} style={{ fontSize: 14 }}>
                {post.answer_preview}
              </Text>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <MaterialIcons name="graphic-eq" size={16} color={theme.colors.brand} />
                <Text variant="caption" color="brand" style={{ fontWeight: '600' }}>
                  {t('card.voiceAnswer')}
                </Text>
              </View>
            )}
          </View>
        ) : (
          <Text variant="bodyMuted" style={{ marginTop: 8, fontSize: 14 }}>
            {t('detail.noAnswer')}
          </Text>
        )}

        {post.comment_count > 0 ? (
          <View
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 }}
          >
            <MaterialIcons name="chat-bubble-outline" size={15} color={theme.colors.textMuted} />
            <Text variant="caption" color="textMuted" style={{ fontWeight: '600' }}>
              {post.comment_count}
            </Text>
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
}
