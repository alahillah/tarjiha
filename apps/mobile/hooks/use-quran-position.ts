import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Bookmark, LastRead } from '@/lib/quran/types';

const LAST_READ_KEY = '@tarjiha/quran/last-read';
const BOOKMARKS_KEY = '@tarjiha/quran/bookmarks';

const LAST_READ_DEBOUNCE_MS = 800;

/**
 * Last-read position, debounced on page settle so fast swiping doesn't
 * hammer AsyncStorage. Hydrates once on mount.
 */
export function useLastRead() {
  const [lastRead, setLastReadState] = useState<LastRead | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(LAST_READ_KEY);
        if (!cancelled && raw) setLastReadState(JSON.parse(raw) as LastRead);
      } catch {
        // start fresh
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const setLastRead = useCallback((page: number, surah: number, ayah: number) => {
    const value: LastRead = { page, surah, ayah, updatedAt: Date.now() };
    setLastReadState(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      AsyncStorage.setItem(LAST_READ_KEY, JSON.stringify(value)).catch(() => {});
    }, LAST_READ_DEBOUNCE_MS);
  }, []);

  return { lastRead, hydrated, setLastRead };
}

export function useBookmarks() {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(BOOKMARKS_KEY);
        if (!cancelled && raw) setBookmarks(JSON.parse(raw) as Bookmark[]);
      } catch {
        // start fresh
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = useCallback((key: string, page: number) => {
    setBookmarks((prev) => {
      const next = prev.some((b) => b.key === key)
        ? prev.filter((b) => b.key !== key)
        : [...prev, { key, page, createdAt: Date.now() }];
      AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const isBookmarked = useCallback(
    (key: string) => bookmarks.some((b) => b.key === key),
    [bookmarks],
  );

  return { bookmarks, toggle, isBookmarked };
}
