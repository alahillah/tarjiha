import type { setAudioModeAsync } from 'expo-audio';

type AudioMode = Parameters<typeof setAudioModeAsync>[0];

/**
 * Baseline session for the whole app: playback works with the mute switch on,
 * continues in the background (voice answers, adhkar), and mixes with other
 * audio. Set once at startup (app/_layout.tsx) and restored after recording.
 */
export const PLAYBACK_AUDIO_MODE: AudioMode = {
  playsInSilentMode: true,
  shouldPlayInBackground: true,
  allowsRecording: false,
  interruptionMode: 'mixWithOthers',
};

/**
 * Session while capturing a voice answer. iOS records silence unless the
 * session allows recording, so this MUST be applied before recorder.record()
 * — and PLAYBACK_AUDIO_MODE restored afterwards, or playback routes to the
 * earpiece instead of the speaker.
 */
export const RECORDING_AUDIO_MODE: AudioMode = {
  ...PLAYBACK_AUDIO_MODE,
  allowsRecording: true,
};
