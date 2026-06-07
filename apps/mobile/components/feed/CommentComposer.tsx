import { useCallback, useState } from 'react';
import { ActivityIndicator, I18nManager, Pressable, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { createFeedComment } from '@/lib/feed';

interface Props {
  postId: string;
  onSent: () => void;
}

/**
 * Sticky comment input. Designed to sit in the screen footer above the
 * keyboard. The send button activates only when there's trimmed text and
 * shows an inline spinner while posting.
 */
export function CommentComposer({ postId, onSent }: Props) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const canSend = text.trim().length > 0 && !sending;

  const send = useCallback(async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      await createFeedComment(postId, body);
      setText('');
      onSent();
    } catch {
      /* keep text so the user can retry */
    } finally {
      setSending(false);
    }
  }, [text, sending, postId, onSent]);

  return (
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
        placeholder={t('detail.addComment')}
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
  );
}
