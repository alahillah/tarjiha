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
import { MediaThumb } from './MediaThumb';

export function FeedPostCard({ post }: { post: FeedPostListItem }) {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();
  const router = useRouter();

  const title = pickI18n(post.title, i18n.language);
  const category = pickI18n(post.category_name, i18n.language);
  const ago = timeAgo(post.created_at);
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
        {/* Author header — avatar, name and time share one compact line */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Avatar name={post.author_name} size={28} />
          <Text variant="label" numberOfLines={1} style={{ flexShrink: 1 }}>
            {post.author_name}
          </Text>
          <Text variant="caption" color="textMuted" style={{ fontSize: 12 }}>
            ·
          </Text>
          <Text variant="caption" color="textMuted" numberOfLines={1} style={{ fontSize: 12 }}>
            {t(ago.key, ago.vars)}
            {post.edited_at ? ` · ${t('detail.edited')}` : ''}
          </Text>
          <View style={{ flex: 1 }} />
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

        {/* Question title only — details and the answer live on the post screen */}
        <Text variant="headingSm" numberOfLines={2} style={{ marginTop: 10 }}>
          {title}
        </Text>

        {/* Media preview (question media preferred, else the answer's) */}
        {media ? (
          <View style={{ marginTop: 10 }}>
            <MediaThumb
              attachment={media}
              onPress={open}
              style={{ width: '100%', aspectRatio: 4 / 5 }}
            />
          </View>
        ) : null}

        {/* Action bar */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginTop: 12,
            paddingTop: 10,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
          }}
        >
          <View
            accessible
            accessibilityLabel={t('card.comment')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
          >
            <MaterialIcons name="chat-bubble-outline" size={18} color={theme.colors.textMuted} />
            {post.comment_count > 0 ? (
              <Text variant="caption" color="textMuted" style={{ fontWeight: '600' }}>
                {String(post.comment_count)}
              </Text>
            ) : null}
          </View>

          <View style={{ flex: 1 }} />

          <Pressable
            onPress={onShare}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('card.share')}
            style={({ pressed }) => ({
              padding: 4,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <MaterialIcons name="share" size={18} color={theme.colors.textMuted} />
          </Pressable>
        </View>
      </Card>
    </Pressable>
  );
}
