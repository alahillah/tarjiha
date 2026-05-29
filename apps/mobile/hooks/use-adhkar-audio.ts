import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import type { AudioMetadata } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';

import { audioUrlForEntry } from '@/data/adhkar-audio-map';

const CACHE_SUBDIR = 'adhkar-audio';

function getCachedFile(entryId: string): File | null {
  const id = entryIdToAudioId(entryId);
  if (id == null) return null;
  const dir = new Directory(Paths.cache, CACHE_SUBDIR);
  return new File(dir, `${id}.mp3`);
}

function entryIdToAudioId(entryId: string): number | null {
  const url = audioUrlForEntry(entryId);
  if (!url) return null;
  const match = url.match(/\/(\d+)\.mp3$/);
  return match ? Number(match[1]) : null;
}

async function ensureCached(entryId: string): Promise<string | null> {
  const url = audioUrlForEntry(entryId);
  if (!url) return null;

  const dir = new Directory(Paths.cache, CACHE_SUBDIR);
  try {
    if (!dir.exists) dir.create({ intermediates: true });
  } catch {
    // dir may already exist; ignore.
  }

  const file = getCachedFile(entryId);
  if (!file) return null;

  if (file.exists) {
    return file.uri;
  }

  try {
    const downloaded = await File.downloadFileAsync(url, dir, { idempotent: true });
    return downloaded.uri;
  } catch {
    // Fall back to streaming directly from the remote URL.
    return url;
  }
}

/**
 * Loads + plays the recitation audio for a given adhkar entry id.
 * - Caches MP3s in the OS cache directory (cleared automatically under disk pressure).
 * - Falls back to streaming if cache writes fail (offline first-play, etc.).
 * - Returns hasAudio=false when no audio is mapped → caller should disable button.
 * - Loop support will be added later.
 */
export function useAdhkarAudio(
  entryId: string | undefined,
  options?: { onComplete?: () => void; metadata?: AudioMetadata; autoPlay?: boolean },
) {
  const onCompleteRef = useRef(options?.onComplete);
  onCompleteRef.current = options?.onComplete;

  // Tracks which entryId was last auto-played to avoid re-triggering on re-renders.
  const autoPlayedForRef = useRef<string | undefined>(undefined);

  const [source, setSource] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const tokenRef = useRef(0);
  const finishHandledRef = useRef(false);

  const hasMapping = useMemo(
    () => (entryId ? audioUrlForEntry(entryId) != null : false),
    [entryId],
  );

  useEffect(() => {
    // Reset on entry change.
    finishHandledRef.current = false;
    setSource(null);
    if (!entryId || !hasMapping) return;

    const token = ++tokenRef.current;
    setPreparing(true);
    let cancelled = false;

    ensureCached(entryId)
      .then((uri) => {
        if (cancelled || token !== tokenRef.current) return;
        setSource(uri);
      })
      .finally(() => {
        if (!cancelled && token === tokenRef.current) setPreparing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [entryId, hasMapping]);

  const player = useAudioPlayer(source ?? null);
  const status = useAudioPlayerStatus(player);

  const playing = !!status?.playing;
  const loading = preparing || (!!source && !status?.isLoaded);

  // Call onComplete when track finishes (no looping — loop support coming later).
  useEffect(() => {
    if (!status?.didJustFinish || finishHandledRef.current) return;
    finishHandledRef.current = true;
    onCompleteRef.current?.();
  }, [status?.didJustFinish]);

  // Auto-play: start playback as soon as the player finishes loading a new entry.
  useEffect(() => {
    if (!options?.autoPlay || !status?.isLoaded || !source || !entryId) return;
    if (autoPlayedForRef.current === entryId) return; // already auto-played this entry
    autoPlayedForRef.current = entryId;
    player.play();
  }, [entryId, options?.autoPlay, player, source, status?.isLoaded]);

  // Activate lock screen controls only once the player is loaded.
  // Returning early (no cleanup) when not loaded means clearLockScreenControls
  // is never called on a player that never had setActiveForLockScreen called —
  // which avoids a native crash when switching entries (source → null → new source).
  useEffect(() => {
    if (!source || !status?.isLoaded) return;

    try {
      player.setActiveForLockScreen(true, options?.metadata, {
        showSeekBackward: false,
        showSeekForward: false,
      });
    } catch {
      return;
    }

    return () => {
      try {
        player.clearLockScreenControls();
      } catch {
        // Player may already be released.
      }
    };
  }, [
    options?.metadata?.albumTitle,
    options?.metadata?.artist,
    options?.metadata?.artworkUrl,
    options?.metadata?.title,
    player,
    source,
    status?.isLoaded,
  ]);

  const toggle = useCallback(() => {
    if (!source) return;
    if (playing) {
      player.pause();
    } else {
      // Restart from beginning when finished.
      if (status?.didJustFinish || (status?.duration && status?.currentTime >= status.duration)) {
        finishHandledRef.current = false;
        player.seekTo(0);
      }
      player.play();
    }
  }, [player, playing, source, status?.didJustFinish, status?.currentTime, status?.duration]);

  const stop = useCallback(() => {
    if (!source) return;
    try {
      player.pause();
      player.seekTo(0);
      finishHandledRef.current = false;
    } catch {
      // Player may already be released.
    }
  }, [player, source]);

  const seekTo = useCallback(
    (seconds: number) => {
      if (!source) return;
      try {
        player.seekTo(Math.max(0, seconds));
        if (status?.didJustFinish) finishHandledRef.current = false;
      } catch {
        // Player may already be released.
      }
    },
    [player, source, status?.didJustFinish],
  );

  return {
    hasAudio: hasMapping,
    playing,
    loading,
    duration: status?.duration ?? 0,
    position: status?.currentTime ?? 0,
    toggle,
    stop,
    seekTo,
  };
}
