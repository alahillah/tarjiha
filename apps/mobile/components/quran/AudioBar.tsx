import { useState } from 'react';
import {
  ActivityIndicator,
  I18nManager,
  Pressable,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { Text } from '@tarjiha/ui';

import type { ReadingPalette } from '@/components/quran/reading-theme';
import surahs from '@/data/surahs.json';
import type { QuranAudioControls } from '@/hooks/use-quran-audio';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { useQuranDownloads } from '@/hooks/use-quran-downloads';
import { enqueue } from '@/lib/quran/download-manager';

/**
 * Recitation bar in the reader's bottom chrome: play the current surah,
 * scrub, and (optionally) download this surah's audio for offline.
 */
export function AudioBar({
  audio,
  palette,
  pageSurah,
  reciter,
}: {
  audio: QuranAudioControls;
  palette: ReadingPalette;
  /** First surah of the currently visible page (default play target). */
  pageSurah: number;
  reciter: string;
}) {
  const { t } = useTranslation('mosque');
  const { isOnline } = useNetworkStatus();
  const { statusOf } = useQuranDownloads();

  const activeSurah = audio.surah ?? pageSurah;
  const surahMeta = surahs.find((s) => s.id === activeSurah);
  const idle = audio.surah == null;

  const audioStatus = statusOf({ kind: 'audio', reciter, surah: activeSurah });
  const canPlay = !idle || isOnline || audioStatus === 'downloaded';

  const handleMainPress = () => {
    if (idle) {
      audio.playSurah(pageSurah);
    } else {
      audio.toggle();
    }
  };

  return (
    <View style={{ paddingHorizontal: 12, paddingVertical: 8, gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable
          onPress={handleMainPress}
          disabled={!canPlay || audio.loading}
          accessibilityRole="button"
          accessibilityLabel={audio.playing ? t('quran.a11y.pause') : t('quran.a11y.play')}
          style={({ pressed }) => ({
            width: 42,
            height: 42,
            borderRadius: 21,
            backgroundColor: canPlay ? palette.marker : palette.line,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.8 : 1,
          })}
        >
          {audio.loading ? (
            <ActivityIndicator size="small" color={palette.page} />
          ) : (
            <MaterialIcons
              name={audio.playing ? 'pause' : 'play-arrow'}
              size={26}
              color={palette.page}
            />
          )}
        </Pressable>

        <View style={{ flex: 1 }}>
          <Text variant="body" style={{ color: palette.ink, fontWeight: '600' }} numberOfLines={1}>
            {surahMeta?.nameTransliteration ?? ''}
          </Text>
          <Text variant="caption" style={{ color: palette.muted }} numberOfLines={1}>
            {t(`quran.audio.${reciter}`, { defaultValue: reciter })}
            {!idle && audio.currentAyah != null ? ` · ${activeSurah}:${audio.currentAyah}` : ''}
          </Text>
        </View>

        {audioStatus === 'downloaded' ? (
          <MaterialIcons name="offline-pin" size={20} color={palette.marker} />
        ) : audioStatus === 'downloading' || audioStatus === 'queued' ? (
          <MaterialIcons name="hourglass-top" size={20} color={palette.muted} />
        ) : (
          <Pressable
            disabled={!isOnline}
            onPress={() => {
              enqueue({ kind: 'segments', reciter });
              enqueue({ kind: 'audio', reciter, surah: activeSurah });
            }}
            accessibilityRole="button"
            accessibilityLabel={t('quran.audio.downloadSurahAudio')}
            hitSlop={8}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <MaterialIcons
              name="download-for-offline"
              size={22}
              color={isOnline ? palette.marker : palette.line}
            />
          </Pressable>
        )}

        {!idle ? (
          <Pressable
            onPress={audio.stop}
            accessibilityRole="button"
            hitSlop={8}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <MaterialIcons name="stop" size={22} color={palette.muted} />
          </Pressable>
        ) : null}
      </View>

      {!idle ? <Scrubber audio={audio} palette={palette} /> : null}
    </View>
  );
}

function fmt(sec: number): string {
  let v = sec;
  if (!Number.isFinite(v) || v < 0) v = 0;
  const m = Math.floor(v / 60);
  const s = Math.floor(v % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function Scrubber({ audio, palette }: { audio: QuranAudioControls; palette: ReadingPalette }) {
  const [width, setWidth] = useState(0);
  const isRTL = I18nManager.isRTL;
  const { duration, position } = audio;
  const ratio = duration > 0 ? Math.max(0, Math.min(1, position / duration)) : 0;

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const seekFromX = (x: number) => {
    if (width <= 0 || duration <= 0) return;
    let r = Math.max(0, Math.min(1, x / width));
    if (isRTL) r = 1 - r;
    audio.seekTo(r * duration);
  };

  if (duration <= 0) return null;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text variant="caption" style={{ color: palette.muted, fontVariant: ['tabular-nums'] }}>
        {fmt(position)}
      </Text>
      <View
        onLayout={onLayout}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e: GestureResponderEvent) => seekFromX(e.nativeEvent.locationX)}
        onResponderMove={(e: GestureResponderEvent) => seekFromX(e.nativeEvent.locationX)}
        style={{ flex: 1, height: 18, justifyContent: 'center' }}
        accessibilityRole="adjustable"
      >
        <View
          style={{
            height: 3,
            borderRadius: 2,
            backgroundColor: palette.line,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          }}
        >
          <View
            style={{
              width: `${ratio * 100}%`,
              height: '100%',
              borderRadius: 2,
              backgroundColor: palette.marker,
            }}
          />
        </View>
      </View>
      <Text variant="caption" style={{ color: palette.muted, fontVariant: ['tabular-nums'] }}>
        {fmt(duration)}
      </Text>
    </View>
  );
}
