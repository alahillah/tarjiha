import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import { AudioPlayer, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';

import { Stack, Text } from '@tarjiha/ui';

import { signFeedAudio, type FeedPostDetail } from '@/lib/feed';

interface Props {
  post: FeedPostDetail;
}

export function FeedAnswerView({ post }: Props) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();

  const hasAudio = !!post.answer_audio_path;
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!post.answer_audio_path) return;
    let cancelled = false;
    signFeedAudio(post.answer_audio_path)
      .then((url) => { if (!cancelled) setAudioUrl(url); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [post.answer_audio_path]);

  return (
    <View
      style={{
        borderStartWidth: 3,
        borderStartColor: theme.colors.brand,
        paddingStart: 14,
        paddingVertical: 4,
      }}
    >
      <Stack gap="sm">
        <Text variant="caption" color="brand" style={{ fontWeight: '600' }}>
          {t('detail.answeredBy', { name: post.sheikh_name })}
        </Text>

        {post.answer_body ? (
          <Text variant="body">{post.answer_body}</Text>
        ) : null}

        {hasAudio ? (
          <>
            {audioUrl ? (
              <AudioPlayButton url={audioUrl} />
            ) : null}
            {post.answer_transcript_status === 'pending' ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <MaterialIcons name="pending" size={14} color={theme.colors.textMuted} />
                <Text variant="caption" color="textMuted">{t('detail.transcribing')}</Text>
              </View>
            ) : null}
            {post.answer_transcript_status === 'done' && post.answer_transcript ? (
              <View
                style={{
                  marginTop: 4,
                  padding: 10,
                  borderRadius: 8,
                  backgroundColor: theme.colors.surfaceMuted,
                }}
              >
                <Text variant="body" style={{ fontSize: 13 }}>
                  {post.answer_transcript}
                </Text>
              </View>
            ) : null}
          </>
        ) : null}
      </Stack>
    </View>
  );
}

function AudioPlayButton({ url }: { url: string }) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const player = useAudioPlayer(url);
  const status = useAudioPlayerStatus(player);

  const toggle = useCallback(() => {
    if (status.playing) {
      player.pause();
    } else {
      player.play();
    }
  }, [player, status.playing]);

  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={t('detail.playAudio')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 8,
        backgroundColor: theme.colors.brandSoft,
        alignSelf: 'flex-start',
      }}
    >
      <MaterialIcons
        name={status.playing ? 'pause' : 'play-arrow'}
        size={20}
        color={theme.colors.brand}
      />
      <Text variant="caption" color="brand" style={{ fontWeight: '600' }}>
        {t('detail.playAudio')}
      </Text>
    </Pressable>
  );
}
