import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import type { AudioMetadata } from 'expo-audio';

import { loadSegments } from '@/lib/quran/content-store';
import {
  enqueue,
  getDownloadState,
  isDownloaded,
  subscribeDownloads,
} from '@/lib/quran/download-manager';
import { audioFile } from '@/lib/quran/paths';
import type { QuranManifest } from '@/lib/quran/types';

/**
 * Gapless surah recitation with per-ayah position tracking.
 *
 * Source resolution mirrors use-adhkar-audio: a downloaded file plays from
 * disk, otherwise the manifest URL streams. Ayah timings come from the
 * reciter's segments bundle ([[ayah, fromMs, toMs], …]); the hook
 * binary-searches them on every status tick and reports ayah changes so the
 * reader can highlight + follow across pages.
 */

type Timings = [number, number, number][];

function ayahAt(timings: Timings, positionMs: number): number | null {
  let lo = 0;
  let hi = timings.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [, from, to] = timings[mid];
    if (positionMs < from) hi = mid - 1;
    else if (positionMs >= to) lo = mid + 1;
    else return timings[mid][0];
  }
  return null;
}

export function useQuranAudio(options: {
  manifest: QuranManifest | null;
  reciter: string;
  metadata?: AudioMetadata;
  onAyahChange?: (surah: number, ayah: number) => void;
}) {
  const { manifest, reciter } = options;
  const onAyahChangeRef = useRef(options.onAyahChange);
  onAyahChangeRef.current = options.onAyahChange;
  const metadataRef = useRef(options.metadata);
  metadataRef.current = options.metadata;

  const [surah, setSurah] = useState<number | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [timings, setTimings] = useState<Timings | null>(null);
  const [currentAyah, setCurrentAyah] = useState<number | null>(null);
  const pendingSeekMsRef = useRef<number | null>(null);
  const autoPlayRef = useRef(false);
  const lastAyahRef = useRef<number | null>(null);

  const completions = useSyncExternalStore(
    subscribeDownloads,
    () => getDownloadState().completions,
  );

  // Resolve playback source whenever the surah or reciter changes.
  useEffect(() => {
    if (surah == null) {
      setSource(null);
      return;
    }
    try {
      const file = audioFile(reciter, surah);
      if (file.exists) {
        setSource(file.uri);
        return;
      }
    } catch {
      // fall through to streaming
    }
    const remote = manifest?.reciters
      .find((r) => r.key === reciter)
      ?.surahs.find((s) => s.id === surah);
    setSource(remote?.url ?? null);
  }, [surah, reciter, manifest, completions]);

  // Segments: load from disk; auto-enqueue the (small) bundle if absent.
  useEffect(() => {
    if (surah == null) return;
    let cancelled = false;
    (async () => {
      const bundle = await loadSegments(reciter);
      if (cancelled) return;
      if (bundle) {
        setTimings((bundle.surahs[String(surah)] ?? null) as Timings | null);
      } else {
        setTimings(null);
        if (manifest && !isDownloaded({ kind: 'segments', reciter })) {
          enqueue({ kind: 'segments', reciter });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [surah, reciter, manifest, completions]);

  const player = useAudioPlayer(source ?? null);
  const status = useAudioPlayerStatus(player);

  // Gate on `surah`: stopping nulls the source, which makes expo-audio recreate
  // the player. expo's useEvent only seeds its state on first mount, so the
  // fresh (source-less) player never emits a PLAYBACK_STATUS_UPDATE and `status`
  // stays stuck at the last `playing: true`. Keying off `surah` (null once
  // stopped) keeps the play/pause button truthful.
  const playing = surah != null && !!status?.playing;
  const loading = !!surah && !!source && !status?.isLoaded;

  // Apply a pending "play from ayah" seek + autoplay once loaded.
  useEffect(() => {
    if (!status?.isLoaded || !source) return;
    if (pendingSeekMsRef.current != null) {
      try {
        player.seekTo(pendingSeekMsRef.current / 1000);
      } catch {
        // player may be mid-replace
      }
      pendingSeekMsRef.current = null;
    }
    if (autoPlayRef.current) {
      autoPlayRef.current = false;
      player.play();
    }
  }, [player, source, status?.isLoaded]);

  // Track the current ayah from playback position.
  useEffect(() => {
    if (!status?.isLoaded || surah == null || !timings) return;
    const positionMs = (status.currentTime ?? 0) * 1000;
    const ayah = ayahAt(timings, positionMs);
    setCurrentAyah(ayah);
    if (ayah != null && ayah !== lastAyahRef.current && status.playing) {
      lastAyahRef.current = ayah;
      onAyahChangeRef.current?.(surah, ayah);
    }
  }, [status?.currentTime, status?.isLoaded, status?.playing, surah, timings]);

  // Lock-screen controls — only after load, mirroring use-adhkar-audio's
  // guard ordering to avoid native crashes on source swaps.
  useEffect(() => {
    if (!source || !status?.isLoaded) return;
    try {
      player.setActiveForLockScreen(true, metadataRef.current, {
        showSeekBackward: true,
        showSeekForward: true,
      });
    } catch {
      return;
    }
    return () => {
      try {
        player.clearLockScreenControls();
      } catch {
        // player may already be released
      }
    };
  }, [player, source, status?.isLoaded, surah]);

  const playSurah = useCallback(
    (nextSurah: number, fromAyah?: number) => {
      autoPlayRef.current = true;
      if (fromAyah != null && timings && nextSurah === surah) {
        const segment = timings.find(([a]) => a === fromAyah);
        if (segment && status?.isLoaded) {
          try {
            player.seekTo(segment[1] / 1000);
            player.play();
          } catch {
            // released player; the source effect will rebuild
          }
          autoPlayRef.current = false;
          return;
        }
      }
      if (fromAyah != null) {
        // Resolve the offset once segments for the new surah are known.
        void loadSegments(reciter).then((bundle) => {
          const segment = (bundle?.surahs[String(nextSurah)] ?? []).find(
            ([a]) => a === fromAyah,
          );
          if (segment) pendingSeekMsRef.current = segment[1];
        });
      }
      lastAyahRef.current = null;
      setSurah(nextSurah);
    },
    [player, reciter, status?.isLoaded, surah, timings],
  );

  const toggle = useCallback(() => {
    if (!source) return;
    if (playing) {
      player.pause();
      return;
    }
    if (status?.didJustFinish) {
      try {
        player.seekTo(0);
      } catch {
        // ignore
      }
    }
    player.play();
  }, [player, playing, source, status?.didJustFinish]);

  const stop = useCallback(() => {
    try {
      player.pause();
    } catch {
      // ignore
    }
    setSurah(null);
    setCurrentAyah(null);
    lastAyahRef.current = null;
  }, [player]);

  const seekTo = useCallback(
    (seconds: number) => {
      if (!source) return;
      try {
        player.seekTo(Math.max(0, seconds));
      } catch {
        // ignore
      }
    },
    [player, source],
  );

  return {
    surah,
    playing,
    loading,
    duration: status?.duration ?? 0,
    position: status?.currentTime ?? 0,
    currentAyah,
    isAudioDownloaded: surah != null && isDownloaded({ kind: 'audio', reciter, surah }),
    playSurah,
    toggle,
    stop,
    seekTo,
  };
}

export type QuranAudioControls = ReturnType<typeof useQuranAudio>;
