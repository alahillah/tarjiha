import { useEffect, useState } from 'react';

import { getPage } from '@/lib/quran/content-store';
import type { PageData } from '@/lib/quran/types';

export type QuranPageState =
  | { state: 'loading' }
  | { state: 'ready'; data: PageData }
  | { state: 'missing' };

/**
 * Resolves one mushaf page from downloaded chapter bundles.
 * `reloadToken` lets callers re-resolve after a download completes.
 */
export function useQuranPage(page: number, reloadToken = 0): QuranPageState {
  const [result, setResult] = useState<QuranPageState>({ state: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setResult({ state: 'loading' });
    (async () => {
      const data = await getPage(page);
      if (cancelled) return;
      setResult(data === 'missing' ? { state: 'missing' } : { state: 'ready', data });
    })();
    return () => {
      cancelled = true;
    };
  }, [page, reloadToken]);

  return result;
}
