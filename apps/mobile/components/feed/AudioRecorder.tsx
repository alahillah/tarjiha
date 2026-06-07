import { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import {
  AudioModule,
  RecordingPresets,
  useAudioRecorder,
  type AudioRecorder as ExpoAudioRecorder,
} from 'expo-audio';

import { Text } from '@tarjiha/ui';

interface Props {
  onRecorded: (uri: string) => void;
}

export function AudioRecorder({ onRecorded }: Props) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const start = useCallback(async () => {
    const status = await AudioModule.requestRecordingPermissionsAsync();
    if (!status.granted) return;

    recorder.prepareToRecordAsync();
    recorder.record();
    setRecording(true);
    setDuration(0);
    timerRef.current = setInterval(() => {
      setDuration((d) => d + 1);
    }, 1000);
  }, [recorder]);

  const stop = useCallback(async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
    await recorder.stop();
    if (recorder.uri) {
      onRecorded(recorder.uri);
    }
  }, [recorder, onRecorded]);

  const formatDuration = (s: number) => {
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return `${min}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Pressable
        onPress={recording ? stop : start}
        accessibilityRole="button"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingVertical: 10,
          paddingHorizontal: 14,
          borderRadius: 8,
          backgroundColor: recording ? '#FEE2E2' : theme.colors.brandSoft,
        }}
      >
        <MaterialIcons
          name={recording ? 'stop' : 'mic'}
          size={20}
          color={recording ? '#DC2626' : theme.colors.brand}
        />
        <Text
          variant="caption"
          style={{
            fontWeight: '600',
            color: recording ? '#DC2626' : theme.colors.brand,
          }}
        >
          {recording ? t('sheikh.stopRecording') : t('sheikh.recordAudio')}
        </Text>
      </Pressable>
      {recording ? (
        <Text variant="caption" color="textMuted">
          {formatDuration(duration)}
        </Text>
      ) : null}
    </View>
  );
}
