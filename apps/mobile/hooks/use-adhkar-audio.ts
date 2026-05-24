import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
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
 * - Returns null `source` when no audio is mapped → caller should disable button.
 *
 * @param loops    How many times to play the track end-to-end (e.g. 3 for Three Quls).
 *                 The track auto-restarts on `didJustFinish` until `loops` iterations complete.
 * @param onComplete Called once after the final loop finishes (used for auto-advance).
 */
export function useAdhkarAudio(
  entryId: string | undefined,
  options?: { loops?: number; onComplete?: () => void },
) {
  const loops = Math.max(1, options?.loops ?? 1);
  const onCompleteRef = useRef(options?.onComplete);
  onCompleteRef.current = options?.onComplete;

  const [source, setSource] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [currentLoop, setCurrentLoop] = useState(1);
  const tokenRef = useRef(0);
  const loopRef = useRef(1);
  const finishHandledRef = useRef(false);

  const hasMapping = useMemo(
    () => (entryId ? audioUrlForEntry(entryId) != null : false),
    [entryId],
  );

  useEffect(() => {
    // Reset on entry change.
    loopRef.current = 1;
    finishHandledRef.current = false;
    setCurrentLoop(1);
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

  // Auto-loop / auto-complete on track finish.
  useEffect(() => {
    if (!status?.didJustFinish || finishHandledRef.current) return;
    finishHandledRef.current = true;

    if (loopRef.current < loops) {
      loopRef.current += 1;
      setCurrentLoop(loopRef.current);
      try {
        player.seekTo(0);
        player.play();
        // Allow next finish to be handled.
        // Use microtask so the player state settles first.
        queueMicrotask(() => {
          finishHandledRef.current = false;
        });
      } catch {
        // Player released; bail.
      }
    } else {
      onCompleteRef.current?.();
    }
  }, [status?.didJustFinish, loops, player]);

  const toggle = useCallback(() => {
    if (!source) return;
    if (playing) {
      player.pause();
    } else {
      // Restart from beginning when finished (resets loop counter).
      if (status?.didJustFinish || (status?.duration && status?.currentTime >= status.duration)) {
        loopRef.current = 1;
        finishHandledRef.current = false;
        setCurrentLoop(1);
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
      loopRef.current = 1;
      finishHandledRef.current = false;
      setCurrentLoop(1);
    } catch {
      // Player may already be released.
    }
  }, [player, source]);

  return {
    hasAudio: hasMapping,
    playing,
    loading,
    toggle,
    stop,
    currentLoop,
    totalLoops: loops,
  };
}
