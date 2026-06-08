import { useCallback, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Button, Text } from '@tarjiha/ui';

import { submitFeedAnswer, uploadFeedAudio, type FeedAttachmentInput } from '@/lib/feed';
import { AudioRecorder } from './AudioRecorder';
import { MediaPickerRow } from './MediaPickerRow';

interface Props {
  postId: string;
  userId: string;
  onSubmitted: () => void;
}

/**
 * Focused composer a verified scholar uses to answer a question — written text,
 * an optional voice note, or both. Encapsulates the upload + submit flow so the
 * question screen stays declarative.
 */
export function SheikhAnswerComposer({ postId, userId, onSubmitted }: Props) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const [answerText, setAnswerText] = useState('');
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<FeedAttachmentInput[]>([]);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaKey, setMediaKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const handleMedia = useCallback((atts: FeedAttachmentInput[], up: boolean) => {
    setAttachments(atts);
    setMediaUploading(up);
  }, []);

  const canSubmit =
    (answerText.trim().length > 0 || !!audioUri || attachments.length > 0) &&
    !submitting &&
    !mediaUploading;

  const submit = useCallback(async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      let audioPath: string | null = null;
      if (audioUri) audioPath = await uploadFeedAudio(userId, postId, audioUri);
      await submitFeedAnswer(postId, answerText.trim() || null, audioPath, attachments);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setAnswerText('');
      setAudioUri(null);
      setAttachments([]);
      setMediaKey((k) => k + 1);
      onSubmitted();
    } catch (err) {
      Alert.alert(t('post.error'), err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }, [canSubmit, audioUri, attachments, userId, postId, answerText, onSubmitted, t]);

  return (
    <View
      style={{
        borderRadius: theme.radii.lg,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.lg,
        gap: theme.spacing.md,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <MaterialIcons name="edit" size={18} color={theme.colors.brand} />
        <Text variant="headingSm" style={{ fontSize: 16 }}>
          {t('sheikh.answerQuestion')}
        </Text>
      </View>

      <TextInput
        value={answerText}
        onChangeText={setAnswerText}
        placeholder={t('sheikh.typeAnswer')}
        placeholderTextColor={theme.colors.textMuted}
        multiline
        maxLength={5000}
        style={{
          backgroundColor: theme.colors.background,
          borderColor: theme.colors.border,
          borderWidth: 1,
          borderRadius: theme.radii.md,
          color: theme.colors.text,
          padding: 14,
          fontSize: 15,
          minHeight: 120,
          textAlignVertical: 'top',
        }}
      />

      {audioUri ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderRadius: theme.radii.md,
            backgroundColor: theme.colors.brandSoft,
          }}
        >
          <MaterialIcons name="graphic-eq" size={18} color={theme.colors.brand} />
          <Text variant="caption" color="brand" style={{ fontWeight: '700', flex: 1 }}>
            {t('sheikh.voiceAttached')}
          </Text>
          <Pressable
            onPress={() => setAudioUri(null)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('sheikh.removeVoice')}
          >
            <MaterialIcons name="close" size={18} color={theme.colors.brand} />
          </Pressable>
        </View>
      ) : (
        <AudioRecorder onRecorded={setAudioUri} />
      )}

      <MediaPickerRow key={mediaKey} userId={userId} onChange={handleMedia} />

      <Button
        label={submitting ? t('sheikh.submittingAnswer') : t('sheikh.submitAnswer')}
        onPress={submit}
        disabled={!canSubmit}
        loading={submitting}
        fullWidth
      />
    </View>
  );
}
