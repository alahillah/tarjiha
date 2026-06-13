import { useCallback, useSyncExternalStore } from 'react';

import {
  getPositionState,
  setLastRead,
  subscribePosition,
  toggleBookmark,
} from '@/lib/quran/position-store';

/**
 * Thin useSyncExternalStore wrappers over the position-store singleton, so
 * last-read and bookmarks update live on every mounted screen (the Quran
 * home stays mounted under the pushed reader).
 */

export function useLastRead() {
  const { lastRead, hydrated } = useSyncExternalStore(subscribePosition, getPositionState);
  return { lastRead, hydrated, setLastRead };
}

export function useBookmarks() {
  const { bookmarks } = useSyncExternalStore(subscribePosition, getPositionState);

  const isBookmarked = useCallback(
    (key: string) => bookmarks.some((b) => b.key === key),
    [bookmarks],
  );

  return { bookmarks, toggle: toggleBookmark, isBookmarked };
}
