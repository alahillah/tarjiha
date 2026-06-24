import { useState } from 'react';
import { ActivityIndicator, I18nManager, Pressable, TextInput, View } from 'react-native';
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
  /** This node's body is being edited inline (one node at a time, tree-managed). */
  isEditing?: boolean;
  onReply: (node: TNode) => void;
  onDelete: (node: TNode) => void;
  onReport: (node: TNode) => void;
  onBlock?: (node: TNode) => void;
  onEditStart: (node: TNode) => void;
  onEditCancel: () => void;
  onEditSave: (node: TNode, body: string) => Promise<void>;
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
  isEditing,
  onReply,
  onDelete,
  onReport,
  onBlock,
  onEditStart,
  onEditCancel,
  onEditSave,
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
              {node.edited_at ? ` · ${t('detail.edited')}` : ''}
            </Text>
          </View>

          {isEditing ? (
            <InlineCommentEditor
              initialValue={node.body ?? ''}
              allowEmpty={!!node.attachments?.length}
              onCancel={onEditCancel}
              onSave={(body) => onEditSave(node, body)}
            />
          ) : node.body ? (
            <Text variant="body" style={{ marginTop: 2, fontSize: 14, lineHeight: 20 }}>
              {node.body}
            </Text>
          ) : null}

          {node.attachments?.length ? (
            <View style={{ marginTop: 8 }}>
              <AttachmentGrid attachments={node.attachments} onOpen={onOpenMedia} />
            </View>
          ) : null}

          {isEditing ? null : (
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
                <>
                  <Pressable
                    onPress={() => onEditStart(node)}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={t('detail.editComment')}
                    style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                  >
                    <MaterialIcons name="edit" size={15} color={theme.colors.textMuted} />
                  </Pressable>
                  <Pressable
                    onPress={() => onDelete(node)}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={t('detail.deleteComment')}
                    style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                  >
                    <MaterialIcons name="delete-outline" size={16} color={theme.colors.textMuted} />
                  </Pressable>
                </>
              ) : (
                <>
                  <Pressable
                    onPress={() => onReport(node)}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={t('report.action')}
                    style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                  >
                    <MaterialIcons name="flag" size={15} color={theme.colors.textMuted} />
                  </Pressable>
                  {onBlock ? (
                    <Pressable
                      onPress={() => onBlock(node)}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={t('block.action')}
                      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                    >
                      <MaterialIcons name="block" size={15} color={theme.colors.textMuted} />
                    </Pressable>
                  ) : null}
                </>
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

/**
 * The in-place body editor — mirrors the CommentComposer input row (cancel +
 * confirm icons) so editing feels like replying. Mounted only while editing,
 * so the draft naturally resets from the node's current body.
 */
function InlineCommentEditor({
  initialValue,
  allowEmpty,
  onCancel,
  onSave,
}: {
  initialValue: string;
  /** Media-only comments may save with an empty body. */
  allowEmpty: boolean;
  onCancel: () => void;
  onSave: (body: string) => Promise<void>;
}) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const [draft, setDraft] = useState(initialValue);
  const [saving, setSaving] = useState(false);

  const canSave = (allowEmpty || draft.trim().length > 0) && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave(draft.trim());
    } finally {
      setSaving(false);
    }
  };

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 8,
        marginTop: 6,
        backgroundColor: theme.colors.surface,
        borderRadius: theme.radii.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingStart: 12,
        paddingEnd: 6,
        paddingVertical: 4,
      }}
    >
      <TextInput
        value={draft}
        onChangeText={setDraft}
        autoFocus
        multiline
        maxLength={1000}
        style={{
          flex: 1,
          color: theme.colors.text,
          fontSize: 14,
          paddingTop: 8,
          paddingBottom: 8,
          maxHeight: 120,
          textAlign: I18nManager.isRTL ? 'right' : 'left',
        }}
      />
      <Pressable
        onPress={onCancel}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t('common:actions.cancel')}
        style={{ width: 30, height: 36, alignItems: 'center', justifyContent: 'center' }}
      >
        <MaterialIcons name="close" size={19} color={theme.colors.textMuted} />
      </Pressable>
      <Pressable
        onPress={save}
        disabled={!canSave}
        accessibilityRole="button"
        accessibilityLabel={t('common:actions.save')}
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: canSave ? theme.colors.brand : theme.colors.surfaceMuted,
        }}
      >
        {saving ? (
          <ActivityIndicator size="small" color={theme.colors.textOnBrand} />
        ) : (
          <MaterialIcons
            name="check"
            size={19}
            color={canSave ? theme.colors.textOnBrand : theme.colors.textMuted}
          />
        )}
      </Pressable>
    </View>
  );
}
