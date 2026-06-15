import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/hooks/use-auth';
import {
  listFeedPosts,
  getFeedPostDetail,
  listMyFeedPosts,
  listSheikhQueue,
  listAvailableSheikhs,
  listFeedCategories,
  listPostThread,
  getSheikhProfile,
  subscribeToFeedPosts,
  subscribeToPostComments,
  subscribeToFeedAnswers,
  type FeedPostListItem,
  type FeedPostDetail,
  type MyFeedPost,
  type SheikhQueueItem,
  type AvailableSheikh,
  type FeedCategory,
  type ThreadNode,
  type SheikhProfile,
  type FeedPostStatus,
  type FeedCursor,
} from '@/lib/feed';

const PAGE_SIZE = 20;

/**
 * How a reload was requested, which decides what the user sees while it runs:
 *  - initial: first load (or dataset switch) — drives the skeleton
 *  - pull:    explicit pull-to-refresh — drives the refresh spinner
 *  - silent:  background revalidation (tab refocus, realtime) — no UI churn,
 *             and errors keep whatever is already on screen
 */
type LoadMode = 'initial' | 'pull' | 'silent';

// ---------------------------------------------------------------------------
// Public feed list (cursor-paginated)
// ---------------------------------------------------------------------------

export function useFeedPosts(categoryId?: string | null) {
  const [posts, setPosts] = useState<FeedPostListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const postsRef = useRef<FeedPostListItem[]>([]);
  const cursorRef = useRef<FeedCursor | null>(null);
  const loadingMoreRef = useRef(false);
  const loadedCategoryRef = useRef<string | null | undefined>(undefined);

  const applyPosts = useCallback((next: FeedPostListItem[]) => {
    postsRef.current = next;
    setPosts(next);
  }, []);

  const load = useCallback(
    async (mode: LoadMode) => {
      if (mode === 'initial') {
        setIsLoading(true);
        applyPosts([]);
      }
      if (mode === 'pull') setRefreshing(true);
      try {
        const data = await listFeedPosts(categoryId);
        const prev = postsRef.current;
        if (mode === 'silent' && prev.length > data.length) {
          // The user has paginated beyond page one. Update/prepend the newest
          // page in place and keep the already-loaded tail (and the cursor)
          // untouched so their scroll position survives the revalidation.
          const freshIds = new Set(data.map((p) => p.id));
          applyPosts([...data, ...prev.filter((p) => !freshIds.has(p.id))]);
        } else {
          applyPosts(data);
          const last = data[data.length - 1];
          cursorRef.current = last ? { ts: last.created_at, id: last.id } : null;
          setHasMore(data.length >= PAGE_SIZE);
        }
      } catch {
        if (mode !== 'silent') applyPosts([]);
      } finally {
        if (mode === 'initial') setIsLoading(false);
        if (mode === 'pull') setRefreshing(false);
      }
    },
    [categoryId, applyPosts],
  );

  // Covers mount, tab refocus, and category switches (the callback identity
  // changes with `load`). Only a fresh dataset shows the skeleton; refocusing
  // the same list revalidates silently.
  useFocusEffect(
    useCallback(() => {
      const key = categoryId ?? null;
      const isNewDataset = loadedCategoryRef.current !== key;
      loadedCategoryRef.current = key;
      void load(isNewDataset ? 'initial' : 'silent');
    }, [categoryId, load]),
  );

  // Realtime: debounce bursts, then revalidate without touching the UI state.
  useEffect(() => {
    let handle: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeToFeedPosts(() => {
      if (handle) clearTimeout(handle);
      handle = setTimeout(() => void load('silent'), 1200);
    });
    return () => {
      if (handle) clearTimeout(handle);
      unsubscribe();
    };
  }, [load]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || !hasMore || !cursorRef.current) return;
    loadingMoreRef.current = true;
    try {
      const data = await listFeedPosts(categoryId, cursorRef.current);
      if (data.length === 0) {
        setHasMore(false);
        return;
      }
      const prev = postsRef.current;
      const seen = new Set(prev.map((p) => p.id));
      applyPosts([...prev, ...data.filter((p) => !seen.has(p.id))]);
      const last = data[data.length - 1];
      cursorRef.current = { ts: last.created_at, id: last.id };
      setHasMore(data.length >= PAGE_SIZE);
    } catch {
      /* network hiccup — scrolling again retries */
    } finally {
      loadingMoreRef.current = false;
    }
  }, [categoryId, hasMore, applyPosts]);

  const refresh = useCallback(() => {
    void load('pull');
  }, [load]);

  return { posts, isLoading, refreshing, loadMore, hasMore, refresh };
}

// ---------------------------------------------------------------------------
// Single post detail with comments
// ---------------------------------------------------------------------------

export function useFeedPostDetail(postId: string) {
  const [post, setPost] = useState<FeedPostDetail | null>(null);
  const [thread, setThread] = useState<ThreadNode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errored, setErrored] = useState(false);
  const hasLoadedRef = useRef(false);

  const load = useCallback(
    async (mode: 'initial' | 'silent') => {
      if (mode === 'initial') {
        setIsLoading(true);
        setErrored(false);
      }
      try {
        const [detail, tree] = await Promise.all([
          getFeedPostDetail(postId),
          listPostThread(postId),
        ]);
        setPost(detail);
        setThread(tree);
        setErrored(false);
      } catch {
        // Deleted, gone private, or a bad deep link — keep stale data on
        // silent revalidations, surface the error state on explicit loads.
        if (mode === 'initial') {
          setPost(null);
          setThread([]);
          setErrored(true);
        }
      } finally {
        if (mode === 'initial') setIsLoading(false);
      }
    },
    [postId],
  );

  // Declared before the focus effect so an in-place postId change resets the
  // flag first and the new post gets a full (skeleton) load, not a silent one.
  useEffect(() => {
    hasLoadedRef.current = false;
  }, [postId]);

  // Mount + refocus; only the first load (per post) shows the skeleton.
  useFocusEffect(
    useCallback(() => {
      void load(hasLoadedRef.current ? 'silent' : 'initial');
      hasLoadedRef.current = true;
    }, [load]),
  );

  useEffect(() => {
    const unsub1 = subscribeToPostComments(postId, () => {
      void listPostThread(postId)
        .then(setThread)
        .catch(() => {});
    });
    const unsub2 = subscribeToFeedAnswers(postId, () => {
      void load('silent');
    });
    return () => {
      unsub1();
      unsub2();
    };
  }, [postId, load]);

  /** Background revalidation after composer actions — no skeleton. */
  const refresh = useCallback(() => {
    void load('silent');
  }, [load]);

  /** Full reload for the error state's retry button. */
  const retry = useCallback(() => {
    void load('initial');
  }, [load]);

  return { post, thread, isLoading, errored, refresh, retry };
}

// ---------------------------------------------------------------------------
// User's own posts
// ---------------------------------------------------------------------------

export function useMyFeedPosts(status?: FeedPostStatus | null) {
  const { user } = useAuth();
  const [posts, setPosts] = useState<MyFeedPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedRef = useRef(false);

  const load = useCallback(
    async (mode: LoadMode) => {
      if (!user) {
        setPosts([]);
        setIsLoading(false);
        return;
      }
      if (mode === 'initial') setIsLoading(true);
      if (mode === 'pull') setRefreshing(true);
      try {
        setPosts(await listMyFeedPosts(status));
      } catch {
        if (mode !== 'silent') setPosts([]);
      } finally {
        if (mode === 'initial') setIsLoading(false);
        if (mode === 'pull') setRefreshing(false);
      }
    },
    [user, status],
  );

  useFocusEffect(
    useCallback(() => {
      void load(hasLoadedRef.current ? 'silent' : 'initial');
      hasLoadedRef.current = true;
    }, [load]),
  );

  const refresh = useCallback(() => {
    void load('pull');
  }, [load]);

  return { posts, isLoading, refreshing, refresh };
}

// ---------------------------------------------------------------------------
// Sheikh's pending queue
// ---------------------------------------------------------------------------

export function useSheikhQueue() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<SheikhQueueItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedRef = useRef(false);

  const load = useCallback(
    async (mode: LoadMode) => {
      if (!user) {
        setPosts([]);
        setIsLoading(false);
        return;
      }
      if (mode === 'initial') setIsLoading(true);
      if (mode === 'pull') setRefreshing(true);
      try {
        setPosts(await listSheikhQueue());
      } catch {
        if (mode !== 'silent') setPosts([]);
      } finally {
        if (mode === 'initial') setIsLoading(false);
        if (mode === 'pull') setRefreshing(false);
      }
    },
    [user],
  );

  useFocusEffect(
    useCallback(() => {
      void load(hasLoadedRef.current ? 'silent' : 'initial');
      hasLoadedRef.current = true;
    }, [load]),
  );

  const refresh = useCallback(() => {
    void load('pull');
  }, [load]);

  return { posts, isLoading, refreshing, refresh };
}

// ---------------------------------------------------------------------------
// Available sheikhs for post creation
// ---------------------------------------------------------------------------

export function useAvailableSheikhs() {
  const [sheikhs, setSheikhs] = useState<AvailableSheikh[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await listAvailableSheikhs();
        if (!cancelled) setSheikhs(data);
      } catch {
        if (!cancelled) setSheikhs([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { sheikhs, isLoading };
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export function useFeedCategories() {
  const [categories, setCategories] = useState<FeedCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await listFeedCategories();
        if (!cancelled) setCategories(data);
      } catch {
        if (!cancelled) setCategories([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { categories, isLoading };
}

// ---------------------------------------------------------------------------
// Current user's sheikh profile
// ---------------------------------------------------------------------------

export function useSheikhProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<SheikhProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const hasLoadedRef = useRef(false);

  const load = useCallback(
    async (mode: 'initial' | 'silent') => {
      if (!user) {
        setProfile(null);
        setIsLoading(false);
        return;
      }
      if (mode === 'initial') setIsLoading(true);
      try {
        setProfile(await getSheikhProfile());
      } catch {
        // Keep the cached profile on silent revalidations (e.g. offline);
        // only clear it on an explicit initial load.
        if (mode === 'initial') setProfile(null);
      } finally {
        if (mode === 'initial') setIsLoading(false);
      }
    },
    [user],
  );

  // Mount + refocus. Only the first load shows the loading state; refocusing
  // the screen (e.g. returning to the feed after answering a question)
  // revalidates the pending-questions count silently so the queue banner
  // doesn't linger with a stale count until the next app launch.
  useFocusEffect(
    useCallback(() => {
      void load(hasLoadedRef.current ? 'silent' : 'initial');
      hasLoadedRef.current = true;
    }, [load]),
  );

  const isSheikh = profile?.verification_status === 'verified';

  const refresh = useCallback(() => load('initial'), [load]);

  return { profile, isSheikh, isLoading, refresh };
}
