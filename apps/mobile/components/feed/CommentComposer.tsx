import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, I18nManager, Pressable, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useAuth } from '@/hooks/use-auth';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { createFeedComment, type FeedAttachmentInput } from '@/lib/feed';
import { MediaPickerRow } from './MediaPickerRow';

interface Props {
  postId: string;
  onSent: () => void;
  /** When set, posts a reply nested under this comment instead of top-level. */
  parentCommentId?: string | null;
  /** Shows a cancel control — used for the inline reply composer. */
  onCancel?: () => void;
  autoFocus?: boolean;
  placeholder?: string;
}

/**
 * Comment / reply input. Doubles as the sticky footer composer (top-level) and
 * the inline reply composer (pass `parentCommentId` + `onCancel`). The send
 * button activates only with trimmed text and shows a spinner while posting.
 */
export function CommentComposer({
  postId,
  onSent,
  parentCommentId = null,
  onCancel,
  autoFocus,
  placeholder,
}: Props) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const { user } = useAuth();
  const { requireAuth } = useRequireAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [attachments, setAttachments] = useState<FeedAttachmentInput[]>([]);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaKey, setMediaKey] = useState(0);

  const handleMedia = useCallback((atts: FeedAttachmentInput[], up: boolean) => {
    setAttachments(atts);
    setMediaUploading(up);
  }, []);

  const canSend = (text.trim().length > 0 || attachments.length > 0) && !sending && !mediaUploading;

  const send = useCallback(async () => {
    // Reading the discussion is open to guests; posting requires a real account.
    if (!requireAuth('comment')) return;
    const body = text.trim();
    if ((!body && attachments.length === 0) || sending || mediaUploading) return;
    setSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      await createFeedComment(postId, body || null, parentCommentId, attachments);
      setText('');
      setAttachments([]);
      setMediaKey((k) => k + 1);
      onSent();
    } catch {
      // Keep text + attachments so the user can retry, but say it failed.
      Alert.alert(t('detail.commentFailed'));
    } finally {
      setSending(false);
    }
  }, [requireAuth, text, attachments, mediaUploading, sending, postId, parentCommentId, onSent, t]);

  return (
    <View style={{ gap: 8 }}>
      {user ? (
        <MediaPickerRow key={mediaKey} compact userId={user.id} onChange={handleMedia} />
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 8,
          backgroundColor: theme.colors.surface,
          borderRadius: theme.radii.lg,
          borderWidth: 1,
          borderColor: theme.colors.border,
          paddingStart: 16,
          paddingEnd: 6,
          paddingVertical: 5,
        }}
      >
        <TextInput
          value={text}
          onChangeText={setText}
          autoFocus={autoFocus}
          placeholder={placeholder ?? t('detail.addComment')}
          placeholderTextColor={theme.colors.textMuted}
          multiline
          maxLength={1000}
          style={{
            flex: 1,
            color: theme.colors.text,
            fontSize: 15,
            paddingTop: 9,
            paddingBottom: 9,
            maxHeight: 120,
            textAlign: I18nManager.isRTL ? 'right' : 'left',
          }}
        />
        {onCancel ? (
          <Pressable
            onPress={onCancel}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('common:actions.cancel')}
            style={{ width: 32, height: 38, alignItems: 'center', justifyContent: 'center' }}
          >
            <MaterialIcons name="close" size={20} color={theme.colors.textMuted} />
          </Pressable>
        ) : null}
        <Pressable
          onPress={send}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel={t('detail.sendComment')}
          style={{
            width: 38,
            height: 38,
            borderRadius: 19,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: canSend ? theme.colors.brand : theme.colors.surfaceMuted,
          }}
        >
          {sending ? (
            <ActivityIndicator size="small" color={theme.colors.textOnBrand} />
          ) : (
            <MaterialIcons
              name="arrow-upward"
              size={20}
              color={canSend ? theme.colors.textOnBrand : theme.colors.textMuted}
            />
          )}
        </Pressable>
      </View>
    </View>
  );
}
