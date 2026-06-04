// Tarjiha — background location resync (Phase 3).
//
// Keeps prayer notifications correct when the user moves *without opening the
// app*. We use geofencing (not continuous updates) so there's no persistent
// foreground-service notification and battery cost stays low:
//
//   - A "leash" region around the user's current location. When they leave it
//     (travelled out of the area / relocated), the task re-runs the schedule
//     sync and re-arms the leash around the new location — so it follows them.
//   - One region per joined mosque (radius = the "you're here" radius) so
//     arriving at / leaving a mosque switches sources precisely.
//
// IMPORTANT: this requires a native rebuild (it adds the iOS `location`
// background mode + Android ACCESS_BACKGROUND_LOCATION) and the user must
// explicitly grant *background* location. We never request it silently — the
// opt-in lives in the notifications settings screen.
//
// The task MUST be defined at module load so the OS can deliver events after
// relaunching the app in the background; `_layout.tsx` imports this module.

import { Platform } from 'react-native';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { haversineKm } from '@tarjiha/core';

import { supabase } from './supabase';
import { syncPrayerNotifications } from './schedule-sync';

export const LOCATION_GEOFENCE_TASK = 'tarjiha-prayer-geofence';

const LEASH_RADIUS_M = 3000; // re-sync once the user leaves a ~3km area
const MOSQUE_RADIUS_M = 2000; // mirrors DEFAULT_NEAR_RADIUS_KM (2km)
const LEASH_ID = 'leash';
const MAX_REGIONS = 18; // iOS caps monitored regions at 20; leave headroom

type Coord = { lat: number; lng: number };

async function currentUserId(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

async function joinedMosqueCoords(userId: string): Promise<{ id: string; lat: number; lng: number }[]> {
  try {
    const { data, error } = await supabase
      .from('mosque_members')
      .select('mosque_id, mosques(lat, lng)')
      .eq('user_id', userId);
    if (error || !data) return [];
    type Row = { mosque_id: string; mosques: { lat: number | string | null; lng: number | string | null } | null };
    return (data as unknown as Row[])
      .map((r) => ({
        id: r.mosque_id,
        lat: r.mosques?.lat != null ? Number(r.mosques.lat) : NaN,
        lng: r.mosques?.lng != null ? Number(r.mosques.lng) : NaN,
      }))
      .filter((m) => Number.isFinite(m.lat) && Number.isFinite(m.lng));
  } catch {
    return [];
  }
}

function buildRegions(center: Coord, mosques: { id: string; lat: number; lng: number }[]): Location.LocationRegion[] {
  const regions: Location.LocationRegion[] = [
    {
      identifier: LEASH_ID,
      latitude: center.lat,
      longitude: center.lng,
      radius: LEASH_RADIUS_M,
      notifyOnEnter: false,
      notifyOnExit: true,
    },
  ];
  // Nearest mosques first so, if we hit the region cap, we keep the relevant ones.
  const sorted = [...mosques].sort(
    (a, b) =>
      haversineKm(center.lat, center.lng, a.lat, a.lng) -
      haversineKm(center.lat, center.lng, b.lat, b.lng),
  );
  for (const m of sorted.slice(0, MAX_REGIONS - 1)) {
    regions.push({
      identifier: `mosque:${m.id}`,
      latitude: m.lat,
      longitude: m.lng,
      radius: MOSQUE_RADIUS_M,
      notifyOnEnter: true,
      notifyOnExit: true,
    });
  }
  return regions;
}

async function currentCenter(): Promise<Coord | null> {
  try {
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  } catch {
    const last = await Location.getLastKnownPositionAsync().catch(() => null);
    return last ? { lat: last.coords.latitude, lng: last.coords.longitude } : null;
  }
}

// Defined at module load: the OS calls this when a monitored region is crossed,
// possibly after relaunching the app in the background.
TaskManager.defineTask(LOCATION_GEOFENCE_TASK, async ({ error }) => {
  if (error) {
    if (__DEV__) console.warn('[geofence] task error', error);
    return;
  }
  const userId = await currentUserId();
  if (!userId) {
    // Signed out — tear down so we stop waking the app.
    await stopBackgroundLocationSync().catch(() => undefined);
    return;
  }
  try {
    await syncPrayerNotifications(userId);
  } catch (e) {
    if (__DEV__) console.warn('[geofence] resync failed', e);
  }
  // Re-arm regions around the (possibly new) location so the leash follows.
  try {
    const center = await currentCenter();
    if (center) {
      const mosques = await joinedMosqueCoords(userId);
      await Location.startGeofencingAsync(LOCATION_GEOFENCE_TASK, buildRegions(center, mosques));
    }
  } catch (e) {
    if (__DEV__) console.warn('[geofence] re-arm failed', e);
  }
});

export async function isBackgroundLocationSyncActive(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return await Location.hasStartedGeofencingAsync(LOCATION_GEOFENCE_TASK);
  } catch {
    return false;
  }
}

/**
 * Start background location resync. With `request: true` (the settings opt-in)
 * we prompt for foreground then background location permission; otherwise we
 * only proceed if both are already granted (used to resume on launch without a
 * surprise prompt). Returns whether monitoring is now active.
 */
export async function startBackgroundLocationSync(opts: { request?: boolean } = {}): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  let fg = await Location.getForegroundPermissionsAsync();
  if (fg.status !== 'granted') {
    if (!opts.request) return false;
    fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') return false;
  }
  let bg = await Location.getBackgroundPermissionsAsync();
  if (bg.status !== 'granted') {
    if (!opts.request) return false;
    bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status !== 'granted') return false;
  }

  const userId = await currentUserId();
  if (!userId) return false;
  const center = await currentCenter();
  if (!center) return false;

  const mosques = await joinedMosqueCoords(userId);
  if (await isBackgroundLocationSyncActive()) {
    await Location.stopGeofencingAsync(LOCATION_GEOFENCE_TASK).catch(() => undefined);
  }
  await Location.startGeofencingAsync(LOCATION_GEOFENCE_TASK, buildRegions(center, mosques));
  return true;
}

export async function stopBackgroundLocationSync(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (await isBackgroundLocationSyncActive()) {
      await Location.stopGeofencingAsync(LOCATION_GEOFENCE_TASK);
    }
  } catch {
    /* ignore */
  }
}
