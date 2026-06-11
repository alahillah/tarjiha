import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/hooks/use-auth';
import {
  getUnreadThreadCount,
  listNotificationThreads,
  listUnreadForPost,
  markAllNotificationsRead,
  markNotificationsRead,
  subscribeToUserNotifications,
  type NotificationThread,
  type UnreadPostNotification,
} from '@/lib/inbox';

const PAGE_SIZE = 30;

/** See use-feed.ts — same load-mode semantics. */
type LoadMode = 'initial' | 'pull' | 'silent';

// ---------------------------------------------------------------------------
// Bell badge — number of questions with unread activity
// ---------------------------------------------------------------------------

export function useUnreadThreadCount() {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  const load = useCallback(async () => {
    if (!user) {
      setCount(0);
      return;
    }
    try {
      setCount(await getUnreadThreadCount());
    } catch {
      /* keep last known count */
    }
  }, [user]);

  // Mount + tab refocus.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Realtime: INSERTs (new activity) and UPDATEs (seen-receipts) both arrive
  // here, so reading a thread anywhere in the app corrects the badge live.
  useEffect(() => {
    if (!user) return;
    let handle: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeToUserNotifications(user.id, () => {
      if (handle) clearTimeout(handle);
      handle = setTimeout(() => void load(), 1200);
    });
    return () => {
      if (handle) clearTimeout(handle);
      unsubscribe();
    };
  }, [user, load]);

  // Foreground fallback for dropped realtime sockets.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load();
    });
    return () => sub.remove();
  }, [load]);

  return { count, refresh: load };
}

// ---------------------------------------------------------------------------
// Inbox list — one row per question (WhatsApp chat list)
// ---------------------------------------------------------------------------

export function useNotificationThreads() {
  const { user } = useAuth();
  const [threads, setThreads] = useState<NotificationThread[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const threadsRef = useRef<NotificationThread[]>([]);
  const cursorRef = useRef<string | null>(null);
  const loadingMoreRef = useRef(false);
  const hasLoadedRef = useRef(false);

  const applyThreads = useCallback((next: NotificationThread[]) => {
    threadsRef.current = next;
    setThreads(next);
  }, []);

  const load = useCallback(
    async (mode: LoadMode) => {
      if (!user) {
        applyThreads([]);
        setIsLoading(false);
        return;
      }
      if (mode === 'initial') setIsLoading(true);
      if (mode === 'pull') setRefreshing(true);
      try {
        const data = await listNotificationThreads();
        const prev = threadsRef.current;
        if (mode === 'silent' && prev.length > data.length) {
          // Paginated beyond page one — refresh the head in place and keep the
          // already-loaded tail so the scroll position survives (see use-feed).
          const freshIds = new Set(data.map((d) => d.post_id));
          applyThreads([...data, ...prev.filter((d) => !freshIds.has(d.post_id))]);
        } else {
          applyThreads(data);
          cursorRef.current = data.length ? data[data.length - 1].latest_created_at : null;
          setHasMore(data.length >= PAGE_SIZE);
        }
      } catch {
        if (mode === 'initial') applyThreads([]);
      } finally {
        if (mode === 'initial') setIsLoading(false);
        if (mode === 'pull') setRefreshing(false);
      }
    },
    [user, applyThreads],
  );

  useFocusEffect(
    useCallback(() => {
      void load(hasLoadedRef.current ? 'silent' : 'initial');
      hasLoadedRef.current = true;
    }, [load]),
  );

  // Live: new activity bumps a thread, seen-receipts shrink its pill.
  useEffect(() => {
    if (!user) return;
    let handle: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeToUserNotifications(user.id, () => {
      if (handle) clearTimeout(handle);
      handle = setTimeout(() => void load('silent'), 1200);
    });
    return () => {
      if (handle) clearTimeout(handle);
      unsubscribe();
    };
  }, [user, load]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || !hasMore || !cursorRef.current) return;
    loadingMoreRef.current = true;
    try {
      const data = await listNotificationThreads(cursorRef.current);
      if (data.length === 0) {
        setHasMore(false);
        return;
      }
      const prev = threadsRef.current;
      const seen = new Set(prev.map((d) => d.post_id));
      applyThreads([...prev, ...data.filter((d) => !seen.has(d.post_id))]);
      cursorRef.current = data[data.length - 1].latest_created_at;
      setHasMore(data.length >= PAGE_SIZE);
    } catch {
      /* network hiccup — scrolling again retries */
    } finally {
      loadingMoreRef.current = false;
    }
  }, [hasMore, applyThreads]);

  const refresh = useCallback(() => {
    void load('pull');
  }, [load]);

  const markAllRead = useCallback(async () => {
    // Optimistic: clear every pill, then let the server (and realtime) settle.
    applyThreads(
      threadsRef.current.map((d) => ({ ...d, unread_count: 0, first_unread_anchor: null })),
    );
    try {
      await markAllNotificationsRead();
    } catch {
      void load('silent');
    }
  }, [applyThreads, load]);

  const hasUnread = threads.some((d) => d.unread_count > 0);

  return { threads, isLoading, refreshing, hasMore, hasUnread, loadMore, refresh, markAllRead };
}

// ---------------------------------------------------------------------------
// Seen-receipts — WhatsApp-accurate read tracking on the post detail screen
// ---------------------------------------------------------------------------

/** A row counts as seen when at least this much of it clears the bottom edge. */
const SEEN_BOTTOM_MARGIN = 40;
/**
 * A row whose top sits just above the viewport is still mostly on screen
 * (rows are ~1–3 lines); without measuring heights this allowance keeps a
 * half-scrolled row from being missed.
 */
const SEEN_TOP_ALLOWANCE = 120;
const FLUSH_DELAY_MS = 1000;

/**
 * Tracks which unread notifications for this post the user has actually seen.
 * Opening the thread marks nothing by itself: comment/reply rows are marked
 * read only when their node enters the viewport (the detail screen feeds
 * scroll + layout geometry in), the answer when the answer card does, and the
 * question itself on open (it is the top of the screen). Entry point doesn't
 * matter — inbox tap and feed tap go through the same screen.
 */
export function useThreadReadReceipts(postId: string) {
  const { user } = useAuth();
  const [unread, setUnread] = useState<UnreadPostNotification[]>([]);

  // Geometry, all content-relative: rows are tree-relative + tree offset.
  const treeOffsetRef = useRef(0);
  const scrollYRef = useRef(0);
  const viewportHRef = useRef(0);
  const answerYRef = useRef<number | null>(null);
  const rowYsRef = useRef(new Map<string, number>());

  const unreadRef = useRef<UnreadPostNotification[]>([]);
  const pendingRef = useRef(new Set<string>());
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    const ids = [...pendingRef.current];
    pendingRef.current.clear();
    if (!ids.length) return;
    // On failure the rows stay unread server-side; the next focus/realtime
    // reload re-tracks them and they re-mark when visible again.
    void markNotificationsRead(ids).catch(() => {});
  }, []);

  const queueSeen = useCallback(
    (ids: string[]) => {
      let added = false;
      for (const id of ids) {
        if (!pendingRef.current.has(id)) {
          pendingRef.current.add(id);
          added = true;
        }
      }
      if (!added) return;
      const next = unreadRef.current.filter((n) => !pendingRef.current.has(n.id));
      unreadRef.current = next;
      setUnread(next);
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
      flushTimerRef.current = setTimeout(flush, FLUSH_DELAY_MS);
    },
    [flush],
  );

  const check = useCallback(() => {
    const list = unreadRef.current;
    if (!list.length || viewportHRef.current <= 0) return;
    const top = scrollYRef.current;
    const bottom = top + viewportHRef.current - SEEN_BOTTOM_MARGIN;
    const seen: string[] = [];
    for (const n of list) {
      let y: number | null = null;
      if (n.kind === 'feed_comment' || n.kind === 'feed_reply') {
        if (!n.anchor) continue;
        const rowY = rowYsRef.current.get(n.anchor);
        if (rowY == null) continue; // collapsed / not rendered → stays unread
        y = treeOffsetRef.current + rowY;
      } else if (n.kind === 'feed_answer') {
        if (answerYRef.current == null) continue;
        y = answerYRef.current;
      } else {
        continue; // feed_question is handled at load time
      }
      if (y >= top - SEEN_TOP_ALLOWANCE && y <= bottom) seen.push(n.id);
    }
    if (seen.length) queueSeen(seen);
  }, [queueSeen]);

  const loadUnread = useCallback(async () => {
    if (!user) return;
    try {
      const rows = await listUnreadForPost(postId);
      const fresh = rows.filter((n) => !pendingRef.current.has(n.id));
      unreadRef.current = fresh;
      setUnread(fresh);
      // The question text is the top of the screen — opening it is seeing it.
      const question = fresh.filter((n) => n.kind === 'feed_question').map((n) => n.id);
      if (question.length) queueSeen(question);
      check();
    } catch {
      /* keep whatever we were tracking */
    }
  }, [user, postId, queueSeen, check]);

  useFocusEffect(
    useCallback(() => {
      void loadUnread();
    }, [loadUnread]),
  );

  // New activity can land while the user is reading this very thread.
  useEffect(() => {
    if (!user) return;
    let handle: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeToUserNotifications(user.id, () => {
      if (handle) clearTimeout(handle);
      handle = setTimeout(() => void loadUnread(), 1200);
    });
    return () => {
      if (handle) clearTimeout(handle);
      unsubscribe();
    };
  }, [user, loadUnread]);

  // Don't lose queued receipts when the user leaves the screen.
  useEffect(() => {
    return () => {
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
      flush();
    };
  }, [flush]);

  /** Comment ids whose rows the ThreadTree should report layouts for. */
  const watchedIds = useMemo(
    () =>
      new Set(
        unread
          .filter((n) => (n.kind === 'feed_comment' || n.kind === 'feed_reply') && n.anchor)
          .map((n) => n.anchor as string),
      ),
    [unread],
  );

  const onWatchedRowLayout = useCallback(
    (id: string, y: number) => {
      rowYsRef.current.set(id, y);
      check();
    },
    [check],
  );

  const onTreeLayout = useCallback(
    (y: number) => {
      treeOffsetRef.current = y;
      check();
    },
    [check],
  );

  const onAnswerLayout = useCallback(
    (y: number) => {
      answerYRef.current = y;
      check();
    },
    [check],
  );

  const onScroll = useCallback(
    (y: number) => {
      scrollYRef.current = y;
      check();
    },
    [check],
  );

  const onViewportLayout = useCallback(
    (height: number) => {
      viewportHRef.current = height;
      check();
    },
    [check],
  );

  return { watchedIds, onWatchedRowLayout, onTreeLayout, onAnswerLayout, onScroll, onViewportLayout };
}
