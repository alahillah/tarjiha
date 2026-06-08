// Tarjiha — background geofencing so prayer reminders follow the user *live*.
//
// We monitor a region around each joined mosque (plus, while on device-location
// fallback, a region around where the user currently is). When the OS detects
// the device crossing a boundary — even with the app killed — it relaunches us
// in the background and fires GEOFENCE_TASK, which re-runs
// syncPrayerNotifications(). That re-applies the 10 km proximity gate: leaving a
// mosque's region cancels its notifications, returning restores them, and
// travelling away from everything switches to device-location reminders.
//
// Requires background ("Always") location permission and a native build with
// the background-location mode enabled (see app.json). Without either it
// degrades gracefully to the foreground-only gate (re-sync on app open).

import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const GEOFENCE_TASK = 'tarjiha-mosque-geofence';

const USER_ID_KEY = 'tarjiha:geofence:userId';
const SIGNATURE_KEY = 'tarjiha:geofence:signature';

export type GeofenceRegion = {
  identifier: string;
  latitude: number;
  longitude: number;
  radius: number;
};

// Registered at module load — this file is imported at app startup (and again
// by the OS when it relaunches us for a transition), so the task is always
// defined before it fires. There's no React context here: read the persisted
// user id and lazily require the scheduler to avoid a static import cycle
// (schedule-sync imports this module). Native only — geofencing is a no-op on web.
if (Platform.OS !== 'web') {
  TaskManager.defineTask(GEOFENCE_TASK, async ({ error }) => {
    if (error) {
      if (__DEV__) console.warn('[geofencing] task error', error.message);
      return;
    }
    try {
      const userId = await AsyncStorage.getItem(USER_ID_KEY);
      if (!userId) return;
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy require breaks the geofencing <-> schedule-sync import cycle
      const { syncPrayerNotifications } = require('./schedule-sync') as typeof import('./schedule-sync');
      await syncPrayerNotifications(userId);
    } catch (e) {
      if (__DEV__) console.warn('[geofencing] task failed', e);
    }
  });
}

export async function hasBackgroundLocationPermission(): Promise<boolean> {
  try {
    const { status } = await Location.getBackgroundPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

/**
 * Escalate to background ("Always") location so geofencing can run with the app
 * closed. Only prompts once foreground location is already granted, and never
 * re-nags after the user has decided. Returns whether it ended up granted.
 */
export async function ensureBackgroundLocationPermission(): Promise<boolean> {
  try {
    const fg = await Location.getForegroundPermissionsAsync();
    if (fg.status !== 'granted') return false;
    const existing = await Location.getBackgroundPermissionsAsync();
    if (existing.status === 'granted') return true;
    if (!existing.canAskAgain) return false;
    const req = await Location.requestBackgroundPermissionsAsync();
    return req.status === 'granted';
  } catch {
    return false;
  }
}

function signature(regions: GeofenceRegion[]): string {
  // Round coords so small GPS jitter doesn't churn the monitored set.
  return regions
    .map(
      (r) =>
        `${r.identifier}:${r.latitude.toFixed(3)}:${r.longitude.toFixed(3)}:${Math.round(r.radius)}`,
    )
    .sort()
    .join('|');
}

/**
 * Start (or replace) geofence monitoring for the given regions. Idempotent: if
 * the set is unchanged and already running it does nothing — which also makes
 * the task → sync → refresh path loop-safe should the OS deliver an initial
 * "enter" on registration. Persists the user id so the background task knows
 * whose schedule to rebuild.
 */
export async function refreshGeofences(
  userId: string,
  regions: GeofenceRegion[],
): Promise<void> {
  await AsyncStorage.setItem(USER_ID_KEY, userId).catch(() => {});

  if (!(await hasBackgroundLocationPermission())) {
    await stopGeofences();
    return;
  }

  const running = await Location.hasStartedGeofencingAsync(GEOFENCE_TASK).catch(() => false);

  if (regions.length === 0) {
    if (running) await stopGeofences();
    return;
  }

  const sig = signature(regions);
  const prevSig = await AsyncStorage.getItem(SIGNATURE_KEY).catch(() => null);
  if (running && prevSig === sig) return; // unchanged — leave the monitor in place

  try {
    if (running) await Location.stopGeofencingAsync(GEOFENCE_TASK);
    await Location.startGeofencingAsync(
      GEOFENCE_TASK,
      regions.map((r) => ({
        identifier: r.identifier,
        latitude: r.latitude,
        longitude: r.longitude,
        radius: r.radius,
        notifyOnEnter: true,
        notifyOnExit: true,
      })),
    );
    await AsyncStorage.setItem(SIGNATURE_KEY, sig).catch(() => {});
  } catch (e) {
    if (__DEV__) console.warn('[geofencing] start failed', e);
  }
}

export async function stopGeofences(): Promise<void> {
  try {
    if (await Location.hasStartedGeofencingAsync(GEOFENCE_TASK).catch(() => false)) {
      await Location.stopGeofencingAsync(GEOFENCE_TASK);
    }
  } catch {
    /* ignore */
  }
  await AsyncStorage.removeItem(SIGNATURE_KEY).catch(() => {});
}

/** Sign-out cleanup: stop monitoring and forget the user. */
export async function clearGeofencing(): Promise<void> {
  await AsyncStorage.removeItem(USER_ID_KEY).catch(() => {});
  await stopGeofences();
}
