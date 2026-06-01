import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useUnistyles } from 'react-native-unistyles';

import { Text } from '@tarjiha/ui';

import { type QaAttachment, signQaAttachment } from '@/lib/qa';

function fmtDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

function fmtSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AttachmentView({
  attachment,
  mine,
}: {
  attachment: QaAttachment;
  mine: boolean;
}) {
  const { theme } = useUnistyles();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    signQaAttachment(attachment.path)
      .then((u) => {
        if (!cancelled) setUrl(u);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attachment.path]);

  if (error) {
    return (
      <Text variant="caption" style={{ color: theme.colors.danger }}>
        ⚠︎
      </Text>
    );
  }

  if (!url) {
    return (
      <View style={{ paddingVertical: theme.spacing.sm }}>
        <ActivityIndicator color={theme.colors.brand} />
      </View>
    );
  }

  if (attachment.type === 'image') {
    const ratio =
      attachment.width && attachment.height
        ? attachment.width / attachment.height
        : 1;
    return (
      <Pressable onPress={() => Linking.openURL(url)}>
        <Image
          source={{ uri: url }}
          style={{
            width: 220,
            height: 220 / Math.max(0.5, Math.min(2, ratio)),
            borderRadius: theme.radii.md,
            backgroundColor: theme.colors.surfaceMuted,
          }}
          contentFit="cover"
          transition={150}
          cachePolicy="memory-disk"
        />
      </Pressable>
    );
  }

  if (attachment.type === 'audio') {
    return <AudioBubble url={url} duration={attachment.duration} mine={mine} />;
  }

  return (
    <Pressable
      onPress={() => Linking.openURL(url)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        paddingVertical: theme.spacing.xs,
      }}
    >
      <MaterialIcons
        name="insert-drive-file"
        size={24}
        color={mine ? theme.colors.surface : theme.colors.brand}
      />
      <View style={{ flexShrink: 1 }}>
        <Text
          numberOfLines={1}
          style={{ color: mine ? theme.colors.surface : theme.colors.text }}
        >
          {attachment.name ?? 'file'}
        </Text>
        {attachment.size ? (
          <Text
            variant="caption"
            style={{
              color: mine ? theme.colors.surface : theme.colors.textMuted,
            }}
          >
            {fmtSize(attachment.size)}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

function AudioBubble({
  url,
  duration,
  mine,
}: {
  url: string;
  duration?: number;
  mine: boolean;
}) {
  const { theme } = useUnistyles();
  const player = useAudioPlayer(url);
  const status = useAudioPlayerStatus(player);
  const fg = mine ? theme.colors.surface : theme.colors.brand;
  const total = status.duration || duration || 0;
  const progress = total > 0 ? Math.min(1, status.currentTime / total) : 0;

  const toggle = () => {
    if (status.playing) {
      player.pause();
    } else {
      if (status.didJustFinish || status.currentTime >= total) {
        void player.seekTo(0);
      }
      player.play();
    }
  };

  return (
    <Pressable
      onPress={toggle}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        minWidth: 180,
        paddingVertical: theme.spacing.xs,
      }}
    >
      <MaterialIcons
        name={status.playing ? 'pause-circle-filled' : 'play-circle-filled'}
        size={34}
        color={fg}
      />
      <View style={{ flex: 1, gap: 4 }}>
        <View
          style={{
            height: 3,
            borderRadius: 2,
            backgroundColor: mine
              ? 'rgba(255,255,255,0.35)'
              : theme.colors.border,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              width: `${progress * 100}%`,
              height: 3,
              backgroundColor: fg,
            }}
          />
        </View>
        <Text variant="caption" style={{ color: fg }}>
          {fmtDuration(status.playing ? status.currentTime : total)}
        </Text>
      </View>
    </Pressable>
  );
}
