import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import * as Haptics from 'expo-haptics';

import { Text } from '@tarjiha/ui';

import { PLAYBACK_AUDIO_MODE, RECORDING_AUDIO_MODE } from '@/lib/audio';

interface Props {
  onRecorded: (uri: string) => void;
}

/**
 * Voice-note recorder for scholar answers. While recording it shows a pulsing
 * red dot and a live timer; tapping again stops and hands the file URI back to
 * the parent composer.
 */
export function AudioRecorder({ onRecorded }: Props) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!recording) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.3, duration: 600, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [recording, pulse]);

  // Restore the playback session if the screen unmounts mid-recording, or the
  // mic-enabled mode would leak and route all later playback to the earpiece.
  const recordingRef = useRef(false);
  useEffect(
    () => () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recordingRef.current) void setAudioModeAsync(PLAYBACK_AUDIO_MODE).catch(() => {});
    },
    [],
  );

  const start = useCallback(async () => {
    const status = await AudioModule.requestRecordingPermissionsAsync();
    if (!status.granted) {
      Alert.alert(t('media.permissionTitle'), t('media.micPermissionBody'));
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    // iOS records silence unless the session allows recording.
    await setAudioModeAsync(RECORDING_AUDIO_MODE);
    await recorder.prepareToRecordAsync();
    recorder.record();
    recordingRef.current = true;
    setRecording(true);
    setDuration(0);
    timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
  }, [recorder, t]);

  const stop = useCallback(async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    recordingRef.current = false;
    setRecording(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    await recorder.stop();
    await setAudioModeAsync(PLAYBACK_AUDIO_MODE).catch(() => {});
    if (recorder.uri) onRecorded(recorder.uri);
  }, [recorder, onRecorded]);

  const formatDuration = (s: number) => {
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return `${min}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <Pressable
      onPress={recording ? stop : start}
      accessibilityRole="button"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: theme.radii.md,
        backgroundColor: recording ? `${theme.colors.danger}1A` : theme.colors.brandSoft,
        alignSelf: 'flex-start',
      }}
    >
      {recording ? (
        <Animated.View
          style={{
            width: 12,
            height: 12,
            borderRadius: 6,
            backgroundColor: theme.colors.danger,
            opacity: pulse,
          }}
        />
      ) : (
        <MaterialIcons name="mic" size={20} color={theme.colors.brand} />
      )}
      <Text
        variant="caption"
        style={{
          fontWeight: '700',
          color: recording ? theme.colors.danger : theme.colors.brand,
        }}
      >
        {recording
          ? `${t('sheikh.stopRecording')}  ·  ${formatDuration(duration)}`
          : t('sheikh.recordAudio')}
      </Text>
    </Pressable>
  );
}
