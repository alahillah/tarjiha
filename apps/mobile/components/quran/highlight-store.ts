/**
 * Tiny module-level store for the highlighted ayah. Pages subscribe via
 * useSyncExternalStore and React.memo so a highlight change only re-renders
 * the page(s) it enters/leaves — never the whole 604-page pager.
 */

export type AyahHighlight = { page: number; ayahKey: string } | null;

let current: AyahHighlight = null;
const listeners = new Set<() => void>();

export function getHighlight(): AyahHighlight {
  return current;
}

export function setHighlight(next: AyahHighlight) {
  if (current === next) return;
  if (current && next && current.page === next.page && current.ayahKey === next.ayahKey) return;
  current = next;
  for (const listener of listeners) listener();
}

export function subscribeHighlight(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
