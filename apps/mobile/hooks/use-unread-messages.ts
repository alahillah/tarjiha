import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { listMyThreads, listSheikhInbox } from '@/lib/qa';

const POLL_INTERVAL_MS = 60_000;

function sumUnread(items: { unread_count: number | null }[]): number {
  return items.reduce((acc, it) => acc + (it.unread_count ?? 0), 0);
}

/**
 * Total unread message count across every conversation the current user is part
 * of — questions they asked plus (for verified scholars) questions they answer.
 * Used to badge the Messages tab icon. Refreshes when the app returns to the
 * foreground and on a slow interval so the badge stays roughly live without a
 * dedicated realtime subscription.
 */
export function useUnreadMessages(): number {
  const [total, setTotal] = useState(0);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const [mine, answering] = await Promise.all([
        listMyThreads().catch(() => []),
        listSheikhInbox().catch(() => []),
      ]);
      if (!mounted.current) return;
      setTotal(sumUnread(mine) + sumUnread(answering));
    } catch {
      // Leave the previous count in place on transient failures.
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    refresh();

    const interval = setInterval(refresh, POLL_INTERVAL_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });

    return () => {
      mounted.current = false;
      clearInterval(interval);
      sub.remove();
    };
  }, [refresh]);

  return total;
}
