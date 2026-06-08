import { useCallback } from 'react';
import { Pressable, Share, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Card, Text } from '@tarjiha/ui';

import { Avatar } from '@/components/ui/Avatar';
import { pickI18n, timeAgo, type FeedPostListItem } from '@/lib/feed';
import { PostStatusBadge } from './PostStatusBadge';
import { MediaThumb } from './MediaThumb';

export function FeedPostCard({ post }: { post: FeedPostListItem }) {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();
  const router = useRouter();

  const title = pickI18n(post.title, i18n.language);
  const body = pickI18n(post.body, i18n.language);
  const category = pickI18n(post.category_name, i18n.language);
  const ago = timeAgo(post.created_at);
  const isAnswered = post.status !== 'pending_sheikh';
  // Lead with the question's own media; otherwise preview the scholar answer's.
  const media = post.post_media ?? post.answer_media;

  const open = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push({ pathname: '/feed/[postId]', params: { postId: post.id } });
  }, [router, post.id]);

  const onShare = useCallback(async () => {
    try {
      await Share.share({ message: title, title: t('card.shareSubject') });
    } catch {
      /* user dismissed */
    }
  }, [title, t]);

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      style={({ pressed }) => ({
        opacity: pressed ? 0.97 : 1,
        transform: [{ scale: pressed ? 0.992 : 1 }],
      })}
    >
      <Card elevation="low">
        {/* Author header */}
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
        </View>

        {/* Question */}
        <View style={{ marginTop: 12, gap: 4 }}>
          <Text variant="headingSm" numberOfLines={2}>
            {title}
          </Text>
          {body ? (
            <Text variant="bodyMuted" numberOfLines={2} style={{ fontSize: 14 }}>
              {body}
            </Text>
          ) : null}
        </View>

        {/* Media preview (question media preferred, else the answer's) */}
        {media ? (
          <View style={{ marginTop: 12 }}>
            <MediaThumb
              attachment={media}
              onPress={open}
              style={{ width: '100%', aspectRatio: 16 / 9 }}
            />
          </View>
        ) : null}

        {/* Answer highlight or awaiting-status */}
        <View style={{ marginTop: 12 }}>
          {isAnswered ? (
            <View
              style={{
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
                <Text variant="body" numberOfLines={2} style={{ fontSize: 14 }}>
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
            <PostStatusBadge status={post.status} />
          )}
        </View>

        {/* Action bar */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginTop: 14,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <MaterialIcons name="chat-bubble-outline" size={16} color={theme.colors.textMuted} />
            <Text variant="caption" color="textMuted" style={{ fontWeight: '600' }}>
              {post.comment_count > 0 ? String(post.comment_count) : t('card.comment')}
            </Text>
          </View>

          <View style={{ flex: 1 }} />

          <Pressable
            onPress={onShare}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('card.share')}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingVertical: 4,
              paddingHorizontal: 6,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <MaterialIcons name="share" size={16} color={theme.colors.textMuted} />
            <Text variant="caption" color="textMuted" style={{ fontWeight: '600' }}>
              {t('card.share')}
            </Text>
          </Pressable>
        </View>
      </Card>
    </Pressable>
  );
}
