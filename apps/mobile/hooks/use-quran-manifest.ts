import { useCallback, useEffect, useRef, useState } from 'react';

import { useNetworkStatus } from '@/hooks/use-network-status';
import {
  getManifest,
  getManifestMeta,
  hasContentBase,
  refreshManifest,
} from '@/lib/quran/manifest';
import type { QuranManifest } from '@/lib/quran/types';

/**
 * Hydrates the Quran content manifest from disk immediately (offline-safe)
 * and refreshes it from the bucket once per mount when online.
 */
export function useQuranManifest() {
  const [manifest, setManifest] = useState<QuranManifest | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [updateRequired, setUpdateRequired] = useState(false);
  const { isOnline } = useNetworkStatus();
  const refreshedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const local = await getManifest();
      if (cancelled) return;
      if (local) setManifest(local);
      setIsLoading(false);
      const meta = await getManifestMeta();
      if (!cancelled && meta?.updateRequired) setUpdateRequired(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isOnline || refreshedRef.current || !hasContentBase()) return;
    refreshedRef.current = true;
    let cancelled = false;
    (async () => {
      const fresh = await refreshManifest();
      if (cancelled) return;
      if (fresh) setManifest(fresh);
      const meta = await getManifestMeta();
      if (!cancelled) setUpdateRequired(!!meta?.updateRequired);
    })();
    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  const refresh = useCallback(async () => {
    const fresh = await refreshManifest();
    if (fresh) setManifest(fresh);
    return fresh;
  }, []);

  return { manifest, isLoading, updateRequired, refresh };
}
