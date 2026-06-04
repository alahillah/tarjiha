// Tarjiha — non-React helper to read the device's location for background /
// non-component contexts (e.g. schedule-sync).
//
// Shares the AsyncStorage cache key with the `useDeviceLocation` hook so a fix
// obtained on any screen is reused here. Crucially, this helper NEVER prompts:
// it only reads GPS when foreground permission is *already* granted. Sync runs
// on every app foreground, so surfacing a permission dialog here would be
// intrusive — callers that have no cached fix and no permission simply get null
// and the caller degrades gracefully.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

// Same key + shape the useDeviceLocation hook persists.
const STORAGE_KEY = 'tarjiha.device-location.v1';
const STALE_AFTER_MS = 24 * 60 * 60 * 1000; // 24h

export type DeviceLocation = { lat: number; lng: number; fetchedAt: number };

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

async function writeCache(loc: DeviceLocation): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(loc));
  } catch {
    /* ignore */
  }
}

/**
 * Returns the device's best-known location without ever prompting:
 *  - If a fresh (<24h) cached fix exists, return it (and refresh in the
 *    background when permission is already granted).
 *  - Else, if foreground location permission is already granted, take a fresh
 *    fix, cache it, and return it.
 *  - Otherwise return the stale cache if any, else null.
 */
export async function getQuietDeviceLocation(): Promise<DeviceLocation | null> {
  const cached = await readCache();

  let granted = false;
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    granted = perm.status === 'granted';
  } catch {
    granted = false;
  }

  // Fresh cache: good enough. Opportunistically refresh for next time.
  if (cached && Date.now() - cached.fetchedAt < STALE_AFTER_MS) {
    if (granted) {
      void Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
        .then((pos) =>
          writeCache({ lat: pos.coords.latitude, lng: pos.coords.longitude, fetchedAt: Date.now() }),
        )
        .catch(() => undefined);
    }
    return cached;
  }

  // Stale or missing cache: try a fresh fix only if we already have permission.
  if (granted) {
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const fresh: DeviceLocation = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        fetchedAt: Date.now(),
      };
      await writeCache(fresh);
      return fresh;
    } catch {
      /* fall through to stale cache */
    }
  }

  return cached;
}
