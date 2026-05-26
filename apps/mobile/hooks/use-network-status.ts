import { useCallback, useEffect, useState } from 'react';
import * as Network from 'expo-network';

type ResolveResult = { online: boolean; resolved: boolean };

/**
 * Determines online status from a NetworkState snapshot.
 *
 * Resolution rules (in priority order):
 *  1. isInternetReachable=true  → online, resolved
 *  2. isInternetReachable=false → offline, resolved
 *  3. isConnected=false         → offline, resolved  (airplane mode etc.)
 *  4. Connected but reachability still probing (null) → optimistic online, NOT resolved
 *
 * Rule 4 prevents false "offline" redirects while iOS probes SCNetworkReachability.
 * The listener fires again once the probe completes and we'll update then.
 */
function resolveState(state: Network.NetworkState): ResolveResult {
  if (state.isInternetReachable === true) return { online: true, resolved: true };
  if (state.isInternetReachable === false) return { online: false, resolved: true };
  if (state.isConnected === false) return { online: false, resolved: true };
  // Connected but isInternetReachable still null — wait for next listener event.
  return { online: true, resolved: false };
}

export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(true);
  const [isResolved, setIsResolved] = useState(false);

  const refresh = useCallback(async () => {
    const state = await Network.getNetworkStateAsync();
    const { online, resolved } = resolveState(state);
    setIsOnline(online);
    setIsResolved(resolved);
    return online;
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Network.getNetworkStateAsync().then((state) => {
      if (cancelled) return;
      const { online, resolved } = resolveState(state);
      setIsOnline(online);
      setIsResolved(resolved);
    });

    const sub = Network.addNetworkStateListener((state) => {
      const { online, resolved } = resolveState(state);
      setIsOnline(online);
      // Once resolved, stay resolved even if next event lacks reachability info.
      if (resolved) setIsResolved(true);
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  return { isOnline, isResolved, refresh };
}
