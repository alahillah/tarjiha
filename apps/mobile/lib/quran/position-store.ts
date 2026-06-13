import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Bookmark, LastRead } from '@/lib/quran/types';

/**
 * Reading position + bookmarks as a module-level store (the same singleton
 * pattern as download-manager). Screens that stay mounted under the reader —
 * the Quran home — see every change live through useSyncExternalStore
 * instead of re-hydrating on remount, and a pending debounced write can
 * never be lost to a screen unmount because the store outlives screens.
 */

const LAST_READ_KEY = '@tarjiha/quran/last-read';
const BOOKMARKS_KEY = '@tarjiha/quran/bookmarks';

/** Page settles during fast swiping shouldn't hammer AsyncStorage. */
const LAST_READ_DEBOUNCE_MS = 800;

export type PositionState = {
  lastRead: LastRead | null;
  bookmarks: Bookmark[];
  hydrated: boolean;
};

let state: PositionState = { lastRead: null, bookmarks: [], hydrated: false };
const listeners = new Set<() => void>();
let hydrationStarted = false;
// In-memory mutations beat the (possibly slower) initial hydration read.
let lastReadMutated = false;
let bookmarksMutated = false;
let writeTimer: ReturnType<typeof setTimeout> | null = null;

function emit(next: Partial<PositionState>) {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

function ensureHydrated() {
  if (hydrationStarted) return;
  hydrationStarted = true;
  void (async () => {
    let lastRead: LastRead | null = null;
    let bookmarks: Bookmark[] = [];
    try {
      const [rawLastRead, rawBookmarks] = await Promise.all([
        AsyncStorage.getItem(LAST_READ_KEY),
        AsyncStorage.getItem(BOOKMARKS_KEY),
      ]);
      if (rawLastRead) lastRead = JSON.parse(rawLastRead) as LastRead;
      if (rawBookmarks) bookmarks = JSON.parse(rawBookmarks) as Bookmark[];
    } catch {
      // start fresh
    }
    emit({
      hydrated: true,
      ...(lastReadMutated ? null : { lastRead }),
      ...(bookmarksMutated ? null : { bookmarks }),
    });
  })();
}

export function subscribePosition(listener: () => void): () => void {
  ensureHydrated();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPositionState(): PositionState {
  return state;
}

export function setLastRead(page: number, surah: number, ayah: number) {
  lastReadMutated = true;
  emit({ lastRead: { page, surah, ayah, updatedAt: Date.now() } });
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    writeTimer = null;
    AsyncStorage.setItem(LAST_READ_KEY, JSON.stringify(state.lastRead)).catch(() => {});
  }, LAST_READ_DEBOUNCE_MS);
}

export function toggleBookmark(key: string, page: number) {
  bookmarksMutated = true;
  const bookmarks = state.bookmarks.some((b) => b.key === key)
    ? state.bookmarks.filter((b) => b.key !== key)
    : [...state.bookmarks, { key, page, createdAt: Date.now() }];
  emit({ bookmarks });
  AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks)).catch(() => {});
}
