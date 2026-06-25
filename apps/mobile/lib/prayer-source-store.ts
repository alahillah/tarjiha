import { useSyncExternalStore } from 'react';

/**
 * Session-scoped store for the user's per-session prayer-time source override
 * (a specific mosque id, or `SOURCE_DEVICE` for "my current location"). Lives
 * outside React so the Home hero and the Prayer detail screen — two separate
 * routes that each call `usePrayerSource` — agree on the active source. The
 * *primary* mosque is persisted separately via the profile; this is only the
 * transient "viewing as" choice and intentionally resets on app restart.
 */
let current: string | null = null;
const listeners = new Set<() => void>();

function getSnapshot(): string | null {
  return current;
}

export function setSourceOverride(id: string | null): void {
  if (current === id) return;
  current = id;
  listeners.forEach((l) => l());
}

export function useSourceOverride(): [string | null, (id: string | null) => void] {
  const value = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getSnapshot,
    getSnapshot,
  );
  return [value, setSourceOverride];
}
