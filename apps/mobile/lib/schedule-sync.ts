// Tarjiha — local notification scheduling for prayer times.
//
// For every mosque the user has joined *and is currently near* (within
// NEAR_MOSQUE_RADIUS_M of their device location) we pull the next 14 days from
// `prayer_schedule_cache` and register one local notification per
// (mosque, date, prayer, kind ∈ {adhan, iqamah, sunrise}) using
// expo-notifications.
//
// Proximity gate: notifications for a joined mosque are only scheduled while
// the device is near it. If the user travels away the next sync (foreground /
// login) drops them; coming back re-adds them. When location is unknown we
// "fail open" and schedule all joined mosques rather than going silent.
//
// Device-location fallback: when the user has *no* joined mosque nearby (none
// joined, or all too far) we still schedule adhan + sunrise reminders computed
// from the device's GPS fix and the user's profile prayer settings — so a
// traveller or someone who hasn't joined a mosque is never left without
// prayer reminders. (Iqamah is mosque-specific and has no device equivalent.)
//
// Tags:
//   identifier: `tarjiha:prayer:<mosqueId|__device__>:<onDate>:<prayer>:<kind>`
//
// Sync runs on:
//   - app foreground / login
//   - successful join/leave
//   - admin edit (already triggers refreshSchedule on the server)
//
// We always cancel-then-reschedule so prefs / location changes take effect
// immediately.

import * as Notifications from 'expo-notifications';
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  calculatePrayerTimes,
  calculatePrayerTimesRange,
  type AsrSchool,
  type CalcMethod,
  type PrayerName,
} from '@tarjiha/core';
import { createI18n, resolveLocale, type Locale } from '@tarjiha/i18n';

import { readCachedDeviceLocation } from '@/hooks/use-device-location';
import { fetchSchedule, refreshSchedule, type ScheduleEntry } from './schedule';
import { supabase } from './supabase';
import { listMyMosques, type MyMosque, type NotifPrefs, type PrayerKey } from './mosques';
import { refreshGeofences, type GeofenceRegion } from './geofencing';

const TAG_PREFIX = 'tarjiha:prayer:';
const HORIZON_DAYS = 14;
const MAX_SCHEDULED = 60; // iOS allows 64 pending; leave a small buffer
const LOCALE_STORAGE_KEY = '@tarjiha/locale';

// How near the device must be to a joined mosque for its prayer notifications
// to fire. Matches the 10 km mosque-discovery radius.
const NEAR_MOSQUE_RADIUS_M = 10_000;

// Sentinel mosque id for device-location ("my current location") notifications.
const DEVICE_SOURCE_ID = '__device__';

// Background geofencing: monitor at most this many regions (iOS caps app-wide
// monitored regions at 20 — leave headroom). While on device-location fallback
// we also watch a wider region around the user so significant travel re-syncs.
const MAX_GEOFENCES = 18;
const DEVICE_ORIGIN_GEOFENCE_ID = '__device_origin__';
const DEVICE_ORIGIN_RADIUS_M = 30_000;

// Daily prayers that get an adhan (sunrise + iqamah handled separately).
// `as const` (not `: PrayerName[]`) keeps the element type narrow so it can
// index DailyPrayerTimes, which has no `jumuah` key.
const DAILY_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

// Notification bodies are baked in at schedule time, so we resolve the user's
// chosen locale (the same key I18nProvider persists) and translate up-front.
type NotifLocalizer = (prayer: PrayerName | null, kind: Kind) => string;

let cachedLocalizer: { locale: Locale; localize: NotifLocalizer } | null = null;

async function getNotifLocalizer(): Promise<NotifLocalizer> {
  const stored = await AsyncStorage.getItem(LOCALE_STORAGE_KEY);
  const locale = resolveLocale(stored);
  if (!cachedLocalizer || cachedLocalizer.locale !== locale) {
    const t = createI18n({ locale }).getFixedT(locale, 'common');
    const localize: NotifLocalizer = (prayer, kind) => {
      if (kind === 'sunrise') return t('notifications.sunriseBody');
      return t(kind === 'adhan' ? 'notifications.adhanBody' : 'notifications.iqamahBody', {
        prayer: prayer ? t(`notifications.prayers.${prayer}`) : '',
      });
    };
    cachedLocalizer = { locale, localize };
  }
  return cachedLocalizer.localize;
}

async function getDeviceTitle(): Promise<string> {
  const stored = await AsyncStorage.getItem(LOCALE_STORAGE_KEY);
  const locale = resolveLocale(stored);
  const t = createI18n({ locale }).getFixedT(locale, 'common');
  return t('notifications.deviceTitle');
}

type Kind = 'adhan' | 'iqamah' | 'sunrise';

function buildId(mosqueId: string, onDate: string, prayer: string, kind: Kind): string {
  return `${TAG_PREFIX}${mosqueId}:${onDate}:${prayer}:${kind}`;
}

function isTarjihaPrayerId(id: string | null | undefined): boolean {
  return !!id && id.startsWith(TAG_PREFIX);
}

function isTarjihaPrayerIdForMosque(id: string | null | undefined, mosqueId: string): boolean {
  return !!id && id.startsWith(`${TAG_PREFIX}${mosqueId}:`);
}

async function cancelAllPrayerNotifications(mosqueId?: string): Promise<void> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of all) {
    const id = n.identifier;
    if (mosqueId ? isTarjihaPrayerIdForMosque(id, mosqueId) : isTarjihaPrayerId(id)) {
      await Notifications.cancelScheduledNotificationAsync(id);
    }
  }
}

function prayerEnabled(prefs: NotifPrefs, prayer: PrayerName | null, kind: Kind): boolean {
  // Sunrise is a standalone toggle (default ON unless explicitly disabled);
  // it has no per-prayer entry.
  if (kind === 'sunrise') return prefs.sunrise !== false;
  if (kind === 'adhan' && prefs.adhan === false) return false;
  if (kind === 'iqamah' && prefs.iqamah === false) return false;
  const per = prefs.perPrayer ?? {};
  // Default ON if not explicitly set to false
  if (prayer && per[prayer as PrayerKey] === false) return false;
  return true;
}

// Great-circle distance in metres (haversine).
function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

type MosquePlan = {
  mosqueId: string;
  mosqueName: string;
  prefs: NotifPrefs;
  lat: number;
  lng: number;
  timezone: string;
  calcMethod: CalcMethod;
  asrSchool: AsrSchool;
};

function pickDisplayName(name: MyMosque['name']): string {
  if (typeof name === 'string') return name;
  if (name && typeof name === 'object') {
    const dict = name as Record<string, string>;
    return dict.en || Object.values(dict)[0] || '';
  }
  return '';
}

async function loadJoinedMosques(userId: string): Promise<MosquePlan[]> {
  // Geo + calc settings come from my_mosques() (cached offline by listMyMosques);
  // per-mosque notification prefs come from mosque_members. Merge by id.
  const [geo, prefsRes] = await Promise.all([
    listMyMosques(userId).catch(() => [] as MyMosque[]),
    supabase.from('mosque_members').select('mosque_id, notif_prefs').eq('user_id', userId),
  ]);

  const prefsById = new Map<string, NotifPrefs>();
  if (!prefsRes.error) {
    for (const r of (prefsRes.data ?? []) as { mosque_id: string; notif_prefs: NotifPrefs | null }[]) {
      prefsById.set(r.mosque_id, r.notif_prefs ?? {});
    }
  }

  return geo.map((m) => ({
    mosqueId: m.id,
    mosqueName: pickDisplayName(m.name),
    prefs: prefsById.get(m.id) ?? {},
    lat: m.lat,
    lng: m.lng,
    timezone: m.timezone,
    calcMethod: m.calcMethod as CalcMethod,
    asrSchool: m.asrSchool as AsrSchool,
  }));
}

type DevicePrayerSettings = {
  calcMethod: CalcMethod;
  asrSchool: AsrSchool;
  prefs: NotifPrefs;
};

async function loadDevicePrayerSettings(userId: string): Promise<DevicePrayerSettings> {
  const { data, error } = await supabase
    .from('profiles')
    .select('calc_method, asr_school, notif_prefs')
    .eq('id', userId)
    .maybeSingle();
  const row = error ? null : data;
  return {
    calcMethod: (row?.calc_method as CalcMethod | undefined) ?? 'muslim_world_league',
    asrSchool: (row?.asr_school as AsrSchool | undefined) ?? 'standard',
    prefs: (row?.notif_prefs as NotifPrefs | null) ?? {},
  };
}

/** Resolve the device location without prompting or forcing a fresh GPS read. */
async function resolveDeviceLocation(): Promise<{ lat: number; lng: number } | null> {
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (perm.status === 'granted') {
      const last = await Location.getLastKnownPositionAsync();
      if (last) return { lat: last.coords.latitude, lng: last.coords.longitude };
    }
  } catch {
    /* fall through to cache */
  }
  const cached = await readCachedDeviceLocation();
  return cached ? { lat: cached.lat, lng: cached.lng } : null;
}

function pickHorizonDates(): { fromDate: string; toDate: string } {
  const today = new Date();
  const end = new Date(today);
  end.setDate(end.getDate() + HORIZON_DAYS);
  const toIso = (d: Date) => d.toISOString().slice(0, 10);
  return { fromDate: toIso(today), toDate: toIso(end) };
}

function todayLocalIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

type ScheduledItem = {
  id: string;
  fireAt: Date;
  title: string;
  body: string;
  data: Record<string, unknown>;
  sound: NonNullable<NotifPrefs['sound']>;
};

function buildItemsForMosque(
  plan: MosquePlan,
  entries: ScheduleEntry[],
  localize: NotifLocalizer,
): ScheduledItem[] {
  const out: ScheduledItem[] = [];
  const now = Date.now();
  const sound: NonNullable<NotifPrefs['sound']> = plan.prefs.sound ?? 'adhan';
  for (const e of entries) {
    if (e.adhanAt.getTime() > now && prayerEnabled(plan.prefs, e.prayer, 'adhan')) {
      out.push({
        id: buildId(plan.mosqueId, e.onDate, e.prayer, 'adhan'),
        fireAt: e.adhanAt,
        title: plan.mosqueName,
        body: localize(e.prayer, 'adhan'),
        data: { mosqueId: plan.mosqueId, prayer: e.prayer, kind: 'adhan', onDate: e.onDate },
        sound,
      });
    }
    if (
      e.iqamahAt &&
      e.iqamahAt.getTime() > now &&
      prayerEnabled(plan.prefs, e.prayer, 'iqamah')
    ) {
      out.push({
        id: buildId(plan.mosqueId, e.onDate, e.prayer, 'iqamah'),
        fireAt: e.iqamahAt,
        title: plan.mosqueName,
        body: localize(e.prayer, 'iqamah'),
        data: { mosqueId: plan.mosqueId, prayer: e.prayer, kind: 'iqamah', onDate: e.onDate },
        sound,
      });
    }
  }

  // Sunrise (Shurūq) — astronomical, never overridden, so compute it client-side
  // from the mosque's coordinates for each scheduled day. The server cache only
  // stores the five daily prayers + jumuah, not sunrise.
  if (prayerEnabled(plan.prefs, null, 'sunrise')) {
    const seenDates = new Set<string>();
    for (const e of entries) {
      if (seenDates.has(e.onDate)) continue;
      seenDates.add(e.onDate);
      const sunrise = calculatePrayerTimes({
        lat: plan.lat,
        lng: plan.lng,
        date: e.onDate,
        calcMethod: plan.calcMethod,
        asrSchool: plan.asrSchool,
      }).sunrise;
      if (sunrise.getTime() > now) {
        out.push({
          id: buildId(plan.mosqueId, e.onDate, 'sunrise', 'sunrise'),
          fireAt: sunrise,
          title: plan.mosqueName,
          body: localize(null, 'sunrise'),
          data: { mosqueId: plan.mosqueId, prayer: 'sunrise', kind: 'sunrise', onDate: e.onDate },
          sound,
        });
      }
    }
  }
  return out;
}

function buildDeviceItems(
  loc: { lat: number; lng: number },
  settings: DevicePrayerSettings,
  title: string,
  localize: NotifLocalizer,
): ScheduledItem[] {
  const out: ScheduledItem[] = [];
  const now = Date.now();
  const sound: NonNullable<NotifPrefs['sound']> = settings.prefs.sound ?? 'adhan';
  const days = calculatePrayerTimesRange({
    lat: loc.lat,
    lng: loc.lng,
    startDate: todayLocalIso(),
    days: HORIZON_DAYS,
    calcMethod: settings.calcMethod,
    asrSchool: settings.asrSchool,
  });

  for (const { date, times } of days) {
    for (const p of DAILY_PRAYERS) {
      const at = times[p];
      if (at.getTime() > now && prayerEnabled(settings.prefs, p, 'adhan')) {
        out.push({
          id: buildId(DEVICE_SOURCE_ID, date, p, 'adhan'),
          fireAt: at,
          title,
          body: localize(p, 'adhan'),
          data: { source: 'device', prayer: p, kind: 'adhan', onDate: date },
          sound,
        });
      }
    }
    if (times.sunrise.getTime() > now && prayerEnabled(settings.prefs, null, 'sunrise')) {
      out.push({
        id: buildId(DEVICE_SOURCE_ID, date, 'sunrise', 'sunrise'),
        fireAt: times.sunrise,
        title,
        body: localize(null, 'sunrise'),
        data: { source: 'device', prayer: 'sunrise', kind: 'sunrise', onDate: date },
        sound,
      });
    }
  }
  return out;
}

async function scheduleItems(items: ScheduledItem[]): Promise<void> {
  if (Platform.OS === 'web') return; // expo-notifications scheduling is no-op on web
  for (const item of items) {
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: item.id,
        content: {
          title: item.title,
          body: item.body,
          data: item.data,
          sound: item.sound === 'silent' ? undefined : 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.fireAt,
          channelId: Platform.OS === 'android' ? 'prayers' : undefined,
        },
      });
    } catch (e) {
      if (__DEV__) console.warn('[schedule-sync] schedule failed', item.id, e);
    }
  }
}

async function ensurePrayerChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('prayers', {
    name: 'Prayer times',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#1F8B4C',
  });
}

export type SyncResult = {
  scheduled: number;
  /** Number of joined mosques actually scheduled (i.e. currently nearby). */
  mosques: number;
  /** True when no joined mosque was nearby and device-location reminders were used. */
  deviceFallback: boolean;
  skipped: 'no-permission' | 'web' | null;
};

export async function syncPrayerNotifications(userId: string): Promise<SyncResult> {
  if (Platform.OS === 'web') {
    return { scheduled: 0, mosques: 0, deviceFallback: false, skipped: 'web' };
  }
  const perm = await Notifications.getPermissionsAsync();
  if (perm.status !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    if (req.status !== 'granted') {
      return { scheduled: 0, mosques: 0, deviceFallback: false, skipped: 'no-permission' };
    }
  }

  await ensurePrayerChannel();

  const localize = await getNotifLocalizer();
  const [plans, deviceLoc] = await Promise.all([
    loadJoinedMosques(userId),
    resolveDeviceLocation(),
  ]);

  // Clean slate so prefs / location changes always take effect.
  await cancelAllPrayerNotifications();

  const { fromDate, toDate } = pickHorizonDates();

  // Build per-source item lists (each joined-and-nearby mosque, plus an optional
  // device-location source) so the MAX_SCHEDULED cap is shared fairly.
  const perSource: ScheduledItem[][] = [];
  let nearbyCount = 0;

  for (const plan of plans) {
    // Proximity gate: skip mosques the user has travelled away from. When the
    // location is unknown we fail open and schedule it anyway.
    if (deviceLoc) {
      const dist = distanceMeters(deviceLoc.lat, deviceLoc.lng, plan.lat, plan.lng);
      if (dist > NEAR_MOSQUE_RADIUS_M) continue;
    }
    nearbyCount++;
    try {
      let entries = await fetchSchedule(plan.mosqueId, { fromDate, toDate });
      if (entries.length === 0) {
        // Cache is empty (e.g. mosque was just joined / created before the
        // nightly cron ran). Force a refresh so the user gets notifications
        // without waiting until midnight.
        try {
          await refreshSchedule(plan.mosqueId, HORIZON_DAYS);
          entries = await fetchSchedule(plan.mosqueId, { fromDate, toDate });
        } catch (re) {
          if (__DEV__) console.warn('[schedule-sync] refresh failed for', plan.mosqueId, re);
        }
      }
      const items = buildItemsForMosque(plan, entries, localize).sort(
        (a, b) => a.fireAt.getTime() - b.fireAt.getTime()
      );
      perSource.push(items);
    } catch (e) {
      if (__DEV__) console.warn('[schedule-sync] fetch failed for', plan.mosqueId, e);
      perSource.push([]);
    }
  }

  // Device-location fallback: no joined mosque is nearby (none joined, or all
  // too far) yet we have a fix → remind based on where the user actually is.
  const deviceFallback = nearbyCount === 0 && !!deviceLoc;
  if (deviceFallback) {
    try {
      const settings = await loadDevicePrayerSettings(userId);
      const title = await getDeviceTitle();
      const items = buildDeviceItems(deviceLoc!, settings, title, localize).sort(
        (a, b) => a.fireAt.getTime() - b.fireAt.getTime()
      );
      if (items.length > 0) perSource.push(items);
    } catch (e) {
      if (__DEV__) console.warn('[schedule-sync] device fallback failed', e);
    }
  }

  // Round-robin pick until we hit MAX_SCHEDULED.
  const picked: ScheduledItem[] = [];
  let cursor = 0;
  while (picked.length < MAX_SCHEDULED) {
    let added = false;
    for (let i = 0; i < perSource.length && picked.length < MAX_SCHEDULED; i++) {
      const list = perSource[i];
      if (cursor < list.length) {
        picked.push(list[cursor]);
        added = true;
      }
    }
    if (!added) break;
    cursor++;
  }

  await scheduleItems(picked);

  // Keep background geofences in sync so the proximity gate works with the app
  // closed: crossing a mosque boundary — or travelling far while on device
  // fallback — wakes us to re-run this sync. No-ops without background
  // permission / a geofencing-capable build.
  try {
    const ordered = deviceLoc
      ? [...plans].sort(
          (a, b) =>
            distanceMeters(deviceLoc.lat, deviceLoc.lng, a.lat, a.lng) -
            distanceMeters(deviceLoc.lat, deviceLoc.lng, b.lat, b.lng),
        )
      : plans;
    const regions: GeofenceRegion[] = ordered.slice(0, MAX_GEOFENCES).map((p) => ({
      identifier: p.mosqueId,
      latitude: p.lat,
      longitude: p.lng,
      radius: NEAR_MOSQUE_RADIUS_M,
    }));
    if (deviceFallback && deviceLoc) {
      regions.push({
        identifier: DEVICE_ORIGIN_GEOFENCE_ID,
        latitude: deviceLoc.lat,
        longitude: deviceLoc.lng,
        radius: DEVICE_ORIGIN_RADIUS_M,
      });
    }
    await refreshGeofences(userId, regions);
  } catch (e) {
    if (__DEV__) console.warn('[schedule-sync] geofence refresh failed', e);
  }

  return { scheduled: picked.length, mosques: nearbyCount, deviceFallback, skipped: null };
}

export async function cancelPrayerNotificationsForMosque(mosqueId: string): Promise<void> {
  await cancelAllPrayerNotifications(mosqueId);
}
