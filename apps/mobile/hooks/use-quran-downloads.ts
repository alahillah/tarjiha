import { useCallback, useSyncExternalStore } from 'react';

import {
  type DownloadJob,
  type DownloadState,
  getDownloadState,
  isDownloaded,
  jobId,
  subscribeDownloads,
} from '@/lib/quran/download-manager';

export type ChapterDownloadStatus = 'downloaded' | 'downloading' | 'queued' | 'error' | 'none';

/**
 * Thin useSyncExternalStore subscription over the download-manager singleton.
 */
export function useQuranDownloads() {
  const state: DownloadState = useSyncExternalStore(subscribeDownloads, getDownloadState);

  const statusOf = useCallback(
    (job: DownloadJob): ChapterDownloadStatus => {
      const id = jobId(job);
      if (state.active && jobId(state.active.job) === id) return 'downloading';
      if (state.pending.some((j) => jobId(j) === id)) return 'queued';
      if (state.errors[id]) return 'error';
      if (isDownloaded(job)) return 'downloaded';
      return 'none';
    },
    [state],
  );

  return { state, statusOf };
}
