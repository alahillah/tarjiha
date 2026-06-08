import { useCallback, useEffect, useState } from 'react';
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
} from '@/lib/feed';

// ---------------------------------------------------------------------------
// Public feed list (cursor-paginated)
// ---------------------------------------------------------------------------

export function useFeedPosts(categoryId?: string | null) {
  const [posts, setPosts] = useState<FeedPostListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await listFeedPosts(categoryId);
      setPosts(data);
      if (data.length > 0) {
        setCursor(data[data.length - 1].created_at);
      }
      setHasMore(data.length >= 20);
    } catch {
      setPosts([]);
    } finally {
      setIsLoading(false);
    }
  }, [categoryId]);

  useEffect(() => {
    void load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    return subscribeToFeedPosts(() => {
      void load();
    });
  }, [load]);

  const loadMore = useCallback(async () => {
    if (!hasMore || !cursor) return;
    try {
      const data = await listFeedPosts(categoryId, cursor);
      if (data.length === 0) {
        setHasMore(false);
        return;
      }
      setPosts((prev) => [...prev, ...data]);
      setCursor(data[data.length - 1].created_at);
      setHasMore(data.length >= 20);
    } catch {
      /* ignore */
    }
  }, [categoryId, cursor, hasMore]);

  return { posts, isLoading, loadMore, hasMore, refresh: load };
}

// ---------------------------------------------------------------------------
// Single post detail with comments
// ---------------------------------------------------------------------------

export function useFeedPostDetail(postId: string) {
  const [post, setPost] = useState<FeedPostDetail | null>(null);
  const [thread, setThread] = useState<ThreadNode[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const [detail, tree] = await Promise.all([getFeedPostDetail(postId), listPostThread(postId)]);
      setPost(detail);
      setThread(tree);
    } catch {
      setPost(null);
      setThread([]);
    } finally {
      setIsLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    void load();
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    const unsub1 = subscribeToPostComments(postId, () => {
      void listPostThread(postId)
        .then(setThread)
        .catch(() => {});
    });
    const unsub2 = subscribeToFeedAnswers(postId, () => {
      void load();
    });
    return () => {
      unsub1();
      unsub2();
    };
  }, [postId, load]);

  return { post, thread, isLoading, refresh: load };
}

// ---------------------------------------------------------------------------
// User's own posts
// ---------------------------------------------------------------------------

export function useMyFeedPosts(status?: FeedPostStatus | null) {
  const { user } = useAuth();
  const [posts, setPosts] = useState<MyFeedPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setPosts([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await listMyFeedPosts(status);
      setPosts(data);
    } catch {
      setPosts([]);
    } finally {
      setIsLoading(false);
    }
  }, [user, status]);

  useEffect(() => {
    void load();
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return { posts, isLoading, refresh: load };
}

// ---------------------------------------------------------------------------
// Sheikh's pending queue
// ---------------------------------------------------------------------------

export function useSheikhQueue() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<SheikhQueueItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setPosts([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await listSheikhQueue();
      setPosts(data);
    } catch {
      setPosts([]);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return { posts, isLoading, refresh: load };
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

  const load = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await getSheikhProfile();
      setProfile(data);
    } catch {
      setProfile(null);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const isSheikh = profile?.verification_status === 'verified';

  return { profile, isSheikh, isLoading, refresh: load };
}
