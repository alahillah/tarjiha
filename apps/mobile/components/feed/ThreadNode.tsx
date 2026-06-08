import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Text } from '@tarjiha/ui';

import { Avatar } from '@/components/ui/Avatar';
import { timeAgo, type FeedAttachment, type ThreadNode as TNode } from '@/lib/feed';
import { AttachmentGrid } from './AttachmentGrid';

interface Props {
  node: TNode;
  /** Left inset in px (already capped by the tree). */
  indent: number;
  isOwn: boolean;
  /** Briefly tinted when reached via a search result / notification deep-link. */
  isHighlighted?: boolean;
  onReply: (node: TNode) => void;
  onDelete: (node: TNode) => void;
  onReport: (node: TNode) => void;
  onOpenMedia?: (attachment: FeedAttachment) => void;
}

/**
 * One node in the reply tree. Verified scholars render with the brand-green
 * `sheikh` avatar + a "Scholar" chip so authoritative replies stand out at any
 * depth. Soft-deleted nodes show a muted tombstone but keep their place (and
 * their children) in the tree.
 */
export function ThreadNode({
  node,
  indent,
  isOwn,
  isHighlighted,
  onReply,
  onDelete,
  onReport,
  onOpenMedia,
}: Props) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const nested = indent > 0;

  if (node.is_deleted) {
    return (
      <View
        style={{
          marginStart: indent,
          paddingVertical: 8,
          paddingStart: nested ? 10 : 0,
          borderStartWidth: nested ? 2 : 0,
          borderStartColor: theme.colors.border,
        }}
      >
        <Text variant="caption" color="textMuted" style={{ fontStyle: 'italic' }}>
          {node.removed_reason === 'moderator'
            ? t('detail.removedByModerator')
            : t('detail.deletedByAuthor')}
        </Text>
      </View>
    );
  }

  const ago = timeAgo(node.created_at);

  return (
    <View
      style={{
        marginStart: indent,
        borderRadius: isHighlighted ? theme.radii.md : undefined,
        backgroundColor: isHighlighted ? theme.colors.brandSoft : undefined,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          gap: 10,
          paddingVertical: 8,
          paddingStart: nested ? 10 : 0,
          borderStartWidth: nested ? 2 : 0,
          borderStartColor: theme.colors.border,
        }}
      >
        <Avatar
          name={node.author_name ?? '?'}
          size={30}
          variant={node.author_is_sheikh ? 'sheikh' : 'user'}
        />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text variant="label" numberOfLines={1} style={{ flexShrink: 1 }}>
              {node.author_name}
            </Text>
            {node.author_is_sheikh ? (
              <View
                style={{
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: theme.radii.pill,
                  backgroundColor: theme.colors.brandSoft,
                }}
              >
                <Text variant="caption" color="brand" style={{ fontSize: 10, fontWeight: '800' }}>
                  {t('detail.scholarChip')}
                </Text>
              </View>
            ) : null}
            <Text variant="caption" color="textMuted" style={{ fontSize: 11 }}>
              {t(ago.key, ago.vars)}
            </Text>
          </View>

          {node.body ? (
            <Text variant="body" style={{ marginTop: 2, fontSize: 14, lineHeight: 20 }}>
              {node.body}
            </Text>
          ) : null}

          {node.attachments?.length ? (
            <View style={{ marginTop: 8 }}>
              <AttachmentGrid attachments={node.attachments} onOpen={onOpenMedia} />
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 8 }}>
            <Pressable
              onPress={() => onReply(node)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={t('detail.reply')}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <MaterialIcons name="reply" size={15} color={theme.colors.textMuted} />
              <Text variant="caption" color="textMuted" style={{ fontWeight: '600' }}>
                {t('detail.reply')}
              </Text>
            </Pressable>

            {isOwn ? (
              <Pressable
                onPress={() => onDelete(node)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={t('detail.deleteComment')}
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <MaterialIcons name="delete-outline" size={16} color={theme.colors.textMuted} />
              </Pressable>
            ) : (
              <Pressable
                onPress={() => onReport(node)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={t('report.action')}
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <MaterialIcons name="flag" size={15} color={theme.colors.textMuted} />
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </View>
  );
}
