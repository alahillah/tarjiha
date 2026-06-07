import { useCallback, useState } from 'react';
import { Alert, FlatList, I18nManager, Pressable, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Stack, Text } from '@tarjiha/ui';

import { useAuth } from '@/hooks/use-auth';
import {
  createFeedComment,
  deleteFeedComment,
  timeAgo,
  type FeedComment,
} from '@/lib/feed';

interface Props {
  postId: string;
  comments: FeedComment[];
  onRefresh: () => void;
}

export function FeedCommentList({ postId, comments, onRefresh }: Props) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const send = useCallback(async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      await createFeedComment(postId, body);
      setText('');
      onRefresh();
    } catch {
      Alert.alert('Error', 'Could not post comment');
    } finally {
      setSending(false);
    }
  }, [text, sending, postId, onRefresh]);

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
  const replies = (parentId: string) =>
    comments.filter((c) => c.parent_comment_id === parentId);

  return (
    <Stack gap="md">
      <Text variant="headingSm">{t('detail.comments')}</Text>

      {topLevel.length === 0 ? (
        <Text variant="bodyMuted">{t('detail.noComments')}</Text>
      ) : (
        topLevel.map((comment) => (
          <View key={comment.id}>
            <CommentRow
              comment={comment}
              isOwn={comment.user_id === user?.id}
              onDelete={handleDelete}
              theme={theme}
              t={t}
            />
            {replies(comment.id).map((reply) => (
              <View key={reply.id} style={{ marginStart: 24 }}>
                <CommentRow
                  comment={reply}
                  isOwn={reply.user_id === user?.id}
                  onDelete={handleDelete}
                  theme={theme}
                  t={t}
                />
              </View>
            ))}
          </View>
        ))
      )}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: theme.colors.surface,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: theme.colors.border,
          paddingHorizontal: 12,
          paddingVertical: 6,
        }}
      >
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('detail.addComment')}
          placeholderTextColor={theme.colors.textMuted}
          style={{
            flex: 1,
            color: theme.colors.text,
            fontSize: 14,
            paddingVertical: 8,
            textAlign: I18nManager.isRTL ? 'right' : 'left',
          }}
          multiline
          maxLength={1000}
        />
        <Pressable onPress={send} disabled={!text.trim() || sending} accessibilityRole="button">
          <MaterialIcons
            name="send"
            size={22}
            color={text.trim() ? theme.colors.brand : theme.colors.textMuted}
            style={{ transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }] }}
          />
        </Pressable>
      </View>
    </Stack>
  );
}

function CommentRow({
  comment,
  isOwn,
  onDelete,
  theme,
  t,
}: {
  comment: FeedComment;
  isOwn: boolean;
  onDelete: (id: string) => void;
  theme: any;
  t: any;
}) {
  const ago = timeAgo(comment.created_at);

  return (
    <View style={{ paddingVertical: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text variant="caption" style={{ fontWeight: '600' }}>
          {comment.author_name}
        </Text>
        <Text variant="caption" color="textMuted" style={{ fontSize: 11 }}>
          {t(ago.key, ago.vars)}
        </Text>
        {isOwn ? (
          <Pressable onPress={() => onDelete(comment.id)} hitSlop={8} accessibilityRole="button">
            <MaterialIcons name="delete-outline" size={14} color={theme.colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      <Text variant="body" style={{ marginTop: 2, fontSize: 13 }}>
        {comment.body}
      </Text>
    </View>
  );
}
