import { useCallback } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';

import { Text } from '@tarjiha/ui';

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Polished inline audio player for a scholar's voice answer: a brand play/pause
 * control, a progress track, and elapsed / total timestamps. Replaces the old
 * "Play audio" pill with something that actually shows playback state.
 */
export function AudioPlayer({ url }: { url: string }) {
  const { t } = useTranslation('common');
  const { theme } = useUnistyles();
  const player = useAudioPlayer(url);
  const status = useAudioPlayerStatus(player);

  const duration = status.duration ?? 0;
  const current = status.currentTime ?? 0;
  const progress = duration > 0 ? Math.min(1, current / duration) : 0;
  const finished = status.didJustFinish || (duration > 0 && current >= duration);

  const toggle = useCallback(() => {
    if (status.playing) {
      player.pause();
    } else {
      if (finished) player.seekTo(0);
      player.play();
    }
  }, [player, status.playing, finished]);

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 10,
        borderRadius: theme.radii.md,
        backgroundColor: theme.colors.surfaceMuted,
      }}
    >
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={status.playing ? t('media.pause') : t('media.play')}
        hitSlop={8}
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: theme.colors.brand,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MaterialIcons
          name={status.playing ? 'pause' : 'play-arrow'}
          size={24}
          color={theme.colors.textOnBrand}
        />
      </Pressable>

      <View style={{ flex: 1, gap: 7 }}>
        <View
          style={{
            height: 4,
            borderRadius: 2,
            backgroundColor: theme.colors.border,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              width: `${progress * 100}%`,
              height: '100%',
              borderRadius: 2,
              backgroundColor: theme.colors.brand,
            }}
          />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="caption" color="textMuted" style={{ fontSize: 11 }}>
            {formatTime(current)}
          </Text>
          <Text variant="caption" color="textMuted" style={{ fontSize: 11 }}>
            {formatTime(duration)}
          </Text>
        </View>
      </View>
    </View>
  );
}
