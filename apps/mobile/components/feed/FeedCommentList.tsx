import { useCallback } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Stack, Text } from '@tarjiha/ui';

import { Avatar } from '@/components/ui/Avatar';
import { useAuth } from '@/hooks/use-auth';
import { deleteFeedComment, timeAgo, type FeedComment } from '@/lib/feed';

interface Props {
  comments: FeedComment[];
  onRefresh: () => void;
}

/**
 * Renders the comment thread (top-level + one level of replies). The compose
 * input lives in the screen's sticky footer (see CommentComposer), keeping the
 * list scrollable and the input always reachable above the keyboard.
 */
export function FeedCommentList({ comments, onRefresh }: Props) {
  const { t } = useTranslation('feed');
  const { user } = useAuth();

  const handleDelete = useCallback(
    (commentId: string) => {
      Alert.alert(t('detail.deleteComment'), t('detail.deleteCommentConfirm'), [
        { text: t('common:cancel', { defaultValue: 'Cancel' }), style: 'cancel' },
        {
          text: t('detail.deleteComment'),
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteFeedComment(commentId);
              onRefresh();
            } catch {
              /* ignore */
            }
          },
        },
      ]);
    },
    [t, onRefresh],
  );

  const topLevel = comments.filter((c) => !c.parent_comment_id);
  const repliesOf = (parentId: string) => comments.filter((c) => c.parent_comment_id === parentId);

  return (
    <Stack gap="md">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text variant="headingSm">{t('detail.comments')}</Text>
        {comments.length > 0 ? (
          <Text variant="caption" color="textMuted">
            {comments.length}
          </Text>
        ) : null}
      </View>

      {topLevel.length === 0 ? (
        <Text variant="bodyMuted">{t('detail.noComments')}</Text>
      ) : (
        topLevel.map((comment) => (
          <View key={comment.id} style={{ gap: 4 }}>
            <CommentRow
              comment={comment}
              isOwn={comment.user_id === user?.id}
              onDelete={handleDelete}
            />
            {repliesOf(comment.id).map((reply) => (
              <View key={reply.id} style={{ marginStart: 28 }}>
                <CommentRow
                  comment={reply}
                  isOwn={reply.user_id === user?.id}
                  onDelete={handleDelete}
                />
              </View>
            ))}
          </View>
        ))
      )}
    </Stack>
  );
}

function CommentRow({
  comment,
  isOwn,
  onDelete,
}: {
  comment: FeedComment;
  isOwn: boolean;
  onDelete: (id: string) => void;
}) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const ago = timeAgo(comment.created_at);

  return (
    <View style={{ flexDirection: 'row', gap: 10, paddingVertical: 6 }}>
      <Avatar name={comment.author_name} size={32} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text variant="label" numberOfLines={1} style={{ flexShrink: 1 }}>
            {comment.author_name}
          </Text>
          <Text variant="caption" color="textMuted" style={{ fontSize: 11 }}>
            {t(ago.key, ago.vars)}
          </Text>
          {isOwn ? (
            <Pressable
              onPress={() => onDelete(comment.id)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('detail.deleteComment')}
            >
              <MaterialIcons name="delete-outline" size={15} color={theme.colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <Text variant="body" style={{ marginTop: 2, fontSize: 14, lineHeight: 20 }}>
          {comment.body}
        </Text>
      </View>
    </View>
  );
}
