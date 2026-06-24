import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Text } from '@tarjiha/ui';

import {
  deleteFeedComment,
  updateFeedComment,
  type FeedAttachment,
  type ThreadNode as TNode,
} from '@/lib/feed';
import { ThreadNode } from './ThreadNode';
import { CommentComposer } from './CommentComposer';

const INDENT_STEP = 14;
const INDENT_CAP = 5; // visual indent stops deepening past this; nodes still render

interface Props {
  postId: string;
  thread: TNode[];
  currentUserId?: string;
  /** Controlled: whether the community discussion is revealed. */
  expanded: boolean;
  onExpandedChange: (value: boolean) => void;
  /** Which node has its inline reply box open (null = none). */
  replyingTo: string | null;
  onReplyingToChange: (id: string | null) => void;
  onChanged: () => void;
  onReport: (node: TNode) => void;
  onBlock?: (node: TNode) => void;
  onOpenMedia?: (attachment: FeedAttachment) => void;
  /** Comment id to deep-link to — its row reports its offset via onAnchorLayout. */
  anchorId?: string | null;
  /** Comment id to flash-highlight (search result / notification target). */
  highlightId?: string | null;
  /** Reports the anchored row's Y offset (within this tree) for scroll-to. */
  onAnchorLayout?: (y: number) => void;
  /** Comment ids with unread notifications — their rows report layout too. */
  watchedIds?: Set<string>;
  /** Reports a watched row's Y offset (within this tree) for seen-receipts. */
  onWatchedRowLayout?: (id: string, y: number) => void;
}

/**
 * Builds the visible render list from the pre-ordered flat thread. The pinned
 * scholar answer lives above this (FeedAnswerView); here, scholar-authored
 * top-level subtrees stay visible while community replies collapse behind a
 * single "View N replies" toggle — keeping the scholar's answer the focus.
 */
function buildRows(thread: TNode[], expanded: boolean): { rows: TNode[]; communityCount: number } {
  const rows: TNode[] = [];
  let hideRootDepth = -1; // currently skipping a hidden community subtree
  let sheikhRootDepth = -1; // inside a scholar-rooted top-level subtree
  let communityCount = 0;

  for (const n of thread) {
    if (sheikhRootDepth >= 0 && n.depth <= sheikhRootDepth) sheikhRootDepth = -1;
    if (n.depth === 0) sheikhRootDepth = n.author_is_sheikh ? 0 : -1;
    if (sheikhRootDepth < 0) communityCount += 1;

    if (hideRootDepth >= 0) {
      if (n.depth > hideRootDepth) continue;
      hideRootDepth = -1;
    }
    if (!expanded && n.depth === 0 && !n.author_is_sheikh) {
      hideRootDepth = 0;
      continue;
    }
    rows.push(n);
  }
  return { rows, communityCount };
}

export function ThreadTree({
  postId,
  thread,
  currentUserId,
  expanded,
  onExpandedChange,
  replyingTo,
  onReplyingToChange,
  onChanged,
  onReport,
  onBlock,
  onOpenMedia,
  anchorId,
  highlightId,
  onAnchorLayout,
  watchedIds,
  onWatchedRowLayout,
}: Props) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();

  const { rows, communityCount } = useMemo(() => buildRows(thread, expanded), [thread, expanded]);

  // The single top-level composer. Opens on tap (like the inline reply box) so
  // only one input is ever visible — no always-on sticky footer field.
  const [composingTop, setComposingTop] = useState(false);

  // Which node is being edited in place. Editing and replying are mutually
  // exclusive so only one input is ever on screen.
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleReply = useCallback(
    (node: TNode) => {
      setEditingId(null);
      onReplyingToChange(node.id);
    },
    [onReplyingToChange],
  );

  const handleEditStart = useCallback(
    (node: TNode) => {
      onReplyingToChange(null);
      setEditingId(node.id);
    },
    [onReplyingToChange],
  );

  const handleEditSave = useCallback(
    async (node: TNode, body: string) => {
      try {
        await updateFeedComment(node.id, body || null);
        setEditingId(null);
        onChanged();
      } catch {
        Alert.alert(t('detail.editFailed'));
      }
    },
    [onChanged, t],
  );

  const handleDelete = useCallback(
    (node: TNode) => {
      Alert.alert(t('detail.deleteComment'), t('detail.deleteCommentConfirm'), [
        { text: t('common:actions.cancel'), style: 'cancel' },
        {
          text: t('detail.deleteComment'),
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteFeedComment(node.id);
              onChanged();
            } catch {
              Alert.alert(t('detail.deleteFailed'));
            }
          },
        },
      ]);
    },
    [t, onChanged],
  );

  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 }}>
        <Text variant="headingSm">{t('detail.comments')}</Text>
        {thread.length > 0 ? (
          <Text variant="caption" color="textMuted">
            {thread.length}
          </Text>
        ) : null}
      </View>

      {composingTop ? (
        <View style={{ marginVertical: 6 }}>
          <CommentComposer
            postId={postId}
            autoFocus
            onSent={() => {
              setComposingTop(false);
              onExpandedChange(true);
              onChanged();
            }}
            onCancel={() => setComposingTop(false)}
          />
        </View>
      ) : (
        <Pressable
          onPress={() => setComposingTop(true)}
          accessibilityRole="button"
          accessibilityLabel={t('detail.addComment')}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radii.lg,
            borderWidth: 1,
            borderColor: theme.colors.border,
            paddingHorizontal: 16,
            paddingVertical: 12,
            marginVertical: 6,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <MaterialIcons name="add-comment" size={18} color={theme.colors.textMuted} />
          <Text variant="bodyMuted" style={{ flex: 1 }}>
            {t('detail.addComment')}
          </Text>
        </Pressable>
      )}

      {thread.length === 0 ? <Text variant="bodyMuted">{t('detail.noComments')}</Text> : null}

      {rows.map((node) => (
        <View
          key={node.id}
          onLayout={
            (anchorId === node.id && onAnchorLayout) || watchedIds?.has(node.id)
              ? (e) => {
                  if (anchorId === node.id) onAnchorLayout?.(e.nativeEvent.layout.y);
                  if (watchedIds?.has(node.id))
                    onWatchedRowLayout?.(node.id, e.nativeEvent.layout.y);
                }
              : undefined
          }
        >
          <ThreadNode
            node={node}
            indent={Math.min(node.depth, INDENT_CAP) * INDENT_STEP}
            isOwn={!!currentUserId && node.user_id === currentUserId}
            isHighlighted={node.id === highlightId}
            isEditing={node.id === editingId}
            onReply={handleReply}
            onDelete={handleDelete}
            onReport={onReport}
            onBlock={onBlock}
            onEditStart={handleEditStart}
            onEditCancel={() => setEditingId(null)}
            onEditSave={handleEditSave}
            onOpenMedia={onOpenMedia}
          />
          {replyingTo === node.id ? (
            <View
              style={{
                marginStart: Math.min(node.depth + 1, INDENT_CAP) * INDENT_STEP,
                marginTop: 4,
                marginBottom: 8,
              }}
            >
              <CommentComposer
                postId={postId}
                parentCommentId={node.id}
                autoFocus
                placeholder={t('detail.replyTo', { name: node.author_name ?? '' })}
                onSent={() => {
                  onReplyingToChange(null);
                  onChanged();
                }}
                onCancel={() => onReplyingToChange(null)}
              />
            </View>
          ) : null}
        </View>
      ))}

      {communityCount > 0 ? (
        <Pressable
          onPress={() => onExpandedChange(!expanded)}
          hitSlop={8}
          accessibilityRole="button"
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingVertical: 10,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <MaterialIcons
            name={expanded ? 'expand-less' : 'expand-more'}
            size={18}
            color={theme.colors.brand}
          />
          <Text variant="caption" color="brand" style={{ fontWeight: '700' }}>
            {expanded
              ? t('detail.hideReplies')
              : t('detail.viewReplies', { count: communityCount })}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
