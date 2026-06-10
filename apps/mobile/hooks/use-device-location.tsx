import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

const STORAGE_KEY = 'tarjiha.device-location.v1';
const STALE_AFTER_MS = 24 * 60 * 60 * 1000; // 24h

export type DeviceLocation = {
  lat: number;
  lng: number;
  fetchedAt: number;
};

/**
 * Reads the last-known device location from cache without touching GPS or
 * permissions. Lets non-React callers (e.g. the notification scheduler) reuse
 * the same fix the UI persisted, instead of re-prompting in the background.
 */
export async function readCachedDeviceLocation(): Promise<DeviceLocation | null> {
  return readCache();
}

export type LocationStatus =
  | 'idle'
  | 'requesting'
  | 'ready'
  | 'denied'
  | 'unavailable';

export type UseDeviceLocation = {
  location: DeviceLocation | null;
  status: LocationStatus;
  /** Re-prompt for permission and fetch a fresh fix. */
  refresh: () => Promise<void>;
};

async function readCache(): Promise<DeviceLocation | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DeviceLocation;
    if (
      typeof parsed?.lat === 'number' &&
      typeof parsed?.lng === 'number' &&
      typeof parsed?.fetchedAt === 'number'
    ) {
      return parsed;
    }
  } catch {
    /* ignore */
  }
  return null;
}

async function writeCache(loc: DeviceLocation) {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(loc));
  } catch {
    /* ignore */
  }
}

/**
 * Returns the user's device location for prayer-time calculation.
 * Prefers a fresh GPS fix; falls back to last-known cached value when
 * permission is denied or the GPS read fails.
 *
 * Pass `enabled: false` while the device location isn't actually needed
 * (e.g. the prayer card is showing a mosque's times) — this defers the OS
 * permission prompt until the user explicitly picks "My current location".
 */
export function useDeviceLocation(enabled = true): UseDeviceLocation {
  const [location, setLocation] = useState<DeviceLocation | null>(null);
  const [status, setStatus] = useState<LocationStatus>('idle');

  const fetchLocation = useCallback(async () => {
    setStatus('requesting');

    // Always seed from cache first so UI has something to render.
    const cached = await readCache();
    if (cached) setLocation(cached);

    try {
      const perm = await Location.getForegroundPermissionsAsync();
      let granted = perm.status === 'granted';
      if (!granted && perm.canAskAgain) {
        const req = await Location.requestForegroundPermissionsAsync();
        granted = req.status === 'granted';
      }
      if (!granted) {
        setStatus(cached ? 'ready' : 'denied');
        return;
      }

      // If we have a recent cached fix, skip the GPS read.
      if (cached && Date.now() - cached.fetchedAt < STALE_AFTER_MS) {
        setStatus('ready');
        // Refresh in the background for next time.
        void Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }).then((pos) => {
          const fresh = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            fetchedAt: Date.now(),
          };
          setLocation(fresh);
          void writeCache(fresh);
        }).catch(() => undefined);
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const fresh: DeviceLocation = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        fetchedAt: Date.now(),
      };
      setLocation(fresh);
      await writeCache(fresh);
      setStatus('ready');
    } catch {
      setStatus(cached ? 'ready' : 'unavailable');
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void fetchLocation();
  }, [enabled, fetchLocation]);

  return { location, status, refresh: fetchLocation };
}
