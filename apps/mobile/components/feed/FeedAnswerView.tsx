import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Text } from '@tarjiha/ui';

import { Avatar } from '@/components/ui/Avatar';
import { pickI18n, signFeedAudio, type FeedAttachment, type FeedPostDetail } from '@/lib/feed';
import { AudioPlayer } from './AudioPlayer';
import { AttachmentGrid } from './AttachmentGrid';

interface Props {
  post: FeedPostDetail;
  onOpenMedia?: (attachment: FeedAttachment) => void;
  onReport?: () => void;
}

/**
 * The scholar's answer — the hero of the question screen. A brand-accented card
 * leads with the verified scholar's identity, then their written answer, voice
 * note, and (when ready) the transcript.
 */
export function FeedAnswerView({ post, onOpenMedia, onReport }: Props) {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();

  const hasAudio = !!post.answer_audio_path;
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const specialization = pickI18n(post.sheikh_specialization, i18n.language);

  useEffect(() => {
    if (!post.answer_audio_path) return;
    let cancelled = false;
    signFeedAudio(post.answer_audio_path)
      .then((url) => {
        if (!cancelled) setAudioUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [post.answer_audio_path]);

  return (
    <View
      style={{
        borderRadius: theme.radii.lg,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderStartWidth: 4,
        borderStartColor: theme.colors.brand,
        padding: theme.spacing.lg,
        gap: theme.spacing.md,
      }}
    >
      {/* Scholar identity */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar name={post.sheikh_name} size={44} variant="sheikh" />
        <View style={{ flex: 1 }}>
          <Text variant="headingSm" numberOfLines={1} style={{ fontSize: 16 }}>
            {post.sheikh_name}
          </Text>
          <Text variant="caption" color="brand" style={{ fontWeight: '600' }}>
            {specialization || t('detail.verifiedScholar')}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <MaterialIcons name="push-pin" size={13} color={theme.colors.brand} />
          <Text variant="caption" color="brand" style={{ fontWeight: '700', fontSize: 11 }}>
            {t('detail.scholarAnswer')}
          </Text>
        </View>
      </View>

      {post.answer_is_deleted ? (
        <Text variant="bodyMuted" style={{ fontStyle: 'italic' }}>
          {t('detail.removedByModerator')}
        </Text>
      ) : (
        <>
          {post.answer_body ? (
            <Text variant="body" style={{ lineHeight: 24 }}>
              {post.answer_body}
            </Text>
          ) : null}

          {post.answer_attachments?.length ? (
            <AttachmentGrid attachments={post.answer_attachments} onOpen={onOpenMedia} />
          ) : null}

          {hasAudio && audioUrl ? <AudioPlayer url={audioUrl} /> : null}

          {hasAudio && post.answer_transcript_status === 'pending' ? (
            <Text variant="caption" color="textMuted">
              {t('detail.transcribing')}
            </Text>
          ) : null}

          {hasAudio && post.answer_transcript_status === 'done' && post.answer_transcript ? (
            <View style={{ gap: 4 }}>
              <Text variant="caption" color="textMuted" style={{ fontWeight: '700' }}>
                {t('detail.transcript')}
              </Text>
              <Text variant="body" style={{ fontSize: 14, lineHeight: 22 }}>
                {post.answer_transcript}
              </Text>
            </View>
          ) : null}

          {onReport ? (
            <Pressable
              onPress={onReport}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={t('report.action')}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                alignSelf: 'flex-start',
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <MaterialIcons name="flag" size={13} color={theme.colors.textMuted} />
              <Text variant="caption" color="textMuted" style={{ fontWeight: '600' }}>
                {t('report.action')}
              </Text>
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}
