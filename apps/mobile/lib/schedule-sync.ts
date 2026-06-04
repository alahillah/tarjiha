// Tarjiha — local notification scheduling for prayer times.
//
// Notifications are *presence-aware*:
//   - When the device is within `radiusKm` of a joined mosque, we schedule that
//     mosque's Adhan + Iqamah from `prayer_schedule_cache` (admin-set times).
//   - When the user has joined no mosque, OR has moved away from every joined
//     mosque (e.g. travelled / relocated), we fall back to Adhan times computed
//     from the *device's current location* + the user's profile calc settings.
//     There is no Iqamah in this mode — there's no mosque to set one.
//   - When we can't read a location at all (no permission, no cached fix) we
//     degrade to the old behaviour (schedule every joined mosque) rather than
//     leaving the user with no prayer notifications.
//
// An optional Sunrise (shurūq) reminder — the end of Fajr — can be enabled in
// the profile notification prefs; it's computed client-side from whichever
// location is active (mosque coords or device) and is OFF by default.
//
// Tags:
//   identifier: `tarjiha:prayer:<source>:<onDate>:<prayer>:<kind>`
//     <source> is a mosque id, or `__device__` for the current-location path.
//
// Sync runs on app foreground / login, join/leave, admin edits, and (Phase 3)
// significant device-location changes. We always cancel-then-reschedule so
// preference and location changes take effect immediately.

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  calculatePrayerTimesRange,
  haversineKm,
  type AsrSchool,
  type CalcMethod,
  type PrayerName,
} from '@tarjiha/core';
import { createI18n, resolveLocale, type Locale } from '@tarjiha/i18n';

import { fetchSchedule, refreshSchedule, type ScheduleEntry } from './schedule';
import { supabase } from './supabase';
import { getQuietDeviceLocation } from './device-location';
import type { NotifPrefs, PrayerKey } from './mosques';
import {
  DEFAULT_NEAR_RADIUS_KM,
  DEFAULT_NOTIF_PREFS,
  type NotifPrefs as ProfileNotifPrefs,
} from './onboarding-state';

const TAG_PREFIX = 'tarjiha:prayer:';
const HORIZON_DAYS = 14;
const MAX_SCHEDULED = 60; // iOS allows 64 pending; leave a small buffer
const LOCALE_STORAGE_KEY = '@tarjiha/locale';

// Pseudo "source" id for current-location (no mosque) notifications.
const DEVICE_SOURCE = '__device__';
// Daily prayers the device-fallback path notifies (no Jumu'ah — that's a mosque
// congregation). Sunrise is handled separately. Literal tuple so each value is a
// known key of `DailyPrayerTimes`.
const DEVICE_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

type Kind = 'adhan' | 'iqamah' | 'sunrise';

// Notification bodies are baked in at schedule time, so we resolve the user's
// chosen locale (the same key I18nProvider persists) and translate up-front.
type NotifLocalizer = (prayer: PrayerName | 'sunrise', kind: Kind) => string;

let cachedLocalizer: { locale: Locale; localize: NotifLocalizer; deviceTitle: string } | null = null;

async function getNotifLocalizer(): Promise<{ localize: NotifLocalizer; deviceTitle: string }> {
  const stored = await AsyncStorage.getItem(LOCALE_STORAGE_KEY);
  const locale = resolveLocale(stored);
  if (!cachedLocalizer || cachedLocalizer.locale !== locale) {
    const t = createI18n({ locale }).getFixedT(locale, 'common');
    const localize: NotifLocalizer = (prayer, kind) => {
      if (kind === 'sunrise') return t('notifications.sunriseBody');
      return t(kind === 'adhan' ? 'notifications.adhanBody' : 'notifications.iqamahBody', {
        prayer: t(`notifications.prayers.${prayer}`),
      });
    };
    cachedLocalizer = { locale, localize, deviceTitle: t('notifications.localTitle') };
  }
  return { localize: cachedLocalizer.localize, deviceTitle: cachedLocalizer.deviceTitle };
}

function buildId(source: string, onDate: string, prayer: PrayerName | 'sunrise', kind: Kind): string {
  return `${TAG_PREFIX}${source}:${onDate}:${prayer}:${kind}`;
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

// Per-mosque preference gate (Adhan / Iqamah from the admin schedule).
function prayerEnabled(prefs: NotifPrefs, prayer: PrayerName, kind: Kind): boolean {
  if (kind === 'adhan' && prefs.adhan === false) return false;
  if (kind === 'iqamah' && prefs.iqamah === false) return false;
  const per = prefs.perPrayer ?? {};
  // Default ON if not explicitly set to false
  if (per[prayer as PrayerKey] === false) return false;
  return true;
}

// Profile preference gate for the device-fallback Adhan path.
function deviceAdhanEnabled(prefs: ProfileNotifPrefs, prayer: PrayerName): boolean {
  if (prefs.adhan === false) return false;
  if (prefs.perPrayer[prayer] === false) return false;
  return true;
}

type MosquePlan = {
  mosqueId: string;
  mosqueName: string;
  prefs: NotifPrefs;
  lat: number | null;
  lng: number | null;
  calcMethod: CalcMethod;
  asrSchool: AsrSchool;
};

async function loadJoinedMosques(userId: string): Promise<MosquePlan[]> {
  type Row = {
    mosque_id: string;
    notif_prefs: NotifPrefs | null;
    mosques: {
      name: Record<string, string> | string | null;
      lat: number | string | null;
      lng: number | string | null;
      calc_method: string | null;
      asr_school: string | null;
    } | null;
  };
  const { data, error } = await supabase
    .from('mosque_members')
    .select('mosque_id, notif_prefs, mosques(name, lat, lng, calc_method, asr_school)')
    .eq('user_id', userId);
  if (error) throw error;
  return ((data ?? []) as unknown as Row[]).map((r) => {
    let displayName = '';
    const name = r.mosques?.name;
    if (typeof name === 'string') displayName = name;
    else if (name && typeof name === 'object') displayName = name.en || Object.values(name)[0] || '';
    return {
      mosqueId: r.mosque_id,
      mosqueName: displayName,
      prefs: r.notif_prefs ?? {},
      lat: r.mosques?.lat != null ? Number(r.mosques.lat) : null,
      lng: r.mosques?.lng != null ? Number(r.mosques.lng) : null,
      calcMethod: (r.mosques?.calc_method ?? 'muslim_world_league') as CalcMethod,
      asrSchool: (r.mosques?.asr_school ?? 'standard') as AsrSchool,
    };
  });
}

type ProfilePrayerSettings = {
  calcMethod: CalcMethod;
  asrSchool: AsrSchool;
  prefs: ProfileNotifPrefs;
};

function normalizeProfilePrefs(raw: unknown): ProfileNotifPrefs {
  if (!raw || typeof raw !== 'object') return DEFAULT_NOTIF_PREFS;
  const v = raw as Partial<ProfileNotifPrefs>;
  return {
    ...DEFAULT_NOTIF_PREFS,
    ...v,
    perPrayer: { ...DEFAULT_NOTIF_PREFS.perPrayer, ...(v.perPrayer ?? {}) },
  };
}

async function loadProfilePrayerSettings(userId: string): Promise<ProfilePrayerSettings | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('calc_method, asr_school, notif_prefs')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as { calc_method: string | null; asr_school: string | null; notif_prefs: unknown };
  return {
    calcMethod: (row.calc_method ?? 'muslim_world_league') as CalcMethod,
    asrSchool: (row.asr_school ?? 'standard') as AsrSchool,
    prefs: normalizeProfilePrefs(row.notif_prefs),
  };
}

function pickHorizonDates(): { fromDate: string; toDate: string } {
  const today = new Date();
  const end = new Date(today);
  end.setDate(end.getDate() + HORIZON_DAYS);
  const toIso = (d: Date) => d.toISOString().slice(0, 10);
  return { fromDate: toIso(today), toDate: toIso(end) };
}

type ScheduledItem = {
  id: string;
  fireAt: Date;
  title: string;
  body: string;
  data: Record<string, unknown>;
  sound: NonNullable<NotifPrefs['sound']>;
};

const byFireAt = (a: ScheduledItem, b: ScheduledItem) => a.fireAt.getTime() - b.fireAt.getTime();

// Mosque path: Adhan + Iqamah from the admin-computed schedule cache.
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
  return out;
}

// Sunrise reminders computed from a set of coordinates (mosque or device).
function buildSunriseItems(
  source: string,
  title: string,
  data: Record<string, unknown>,
  lat: number,
  lng: number,
  calcMethod: CalcMethod,
  asrSchool: AsrSchool,
  sound: NonNullable<NotifPrefs['sound']>,
  localize: NotifLocalizer,
): ScheduledItem[] {
  const out: ScheduledItem[] = [];
  const now = Date.now();
  const { fromDate } = pickHorizonDates();
  const range = calculatePrayerTimesRange({ lat, lng, calcMethod, asrSchool, startDate: fromDate, days: HORIZON_DAYS });
  for (const day of range) {
    const sr = day.times.sunrise;
    if (sr.getTime() > now) {
      out.push({
        id: buildId(source, day.date, 'sunrise', 'sunrise'),
        fireAt: sr,
        title,
        body: localize('sunrise', 'sunrise'),
        data: { ...data, prayer: 'sunrise', kind: 'sunrise', onDate: day.date },
        sound,
      });
    }
  }
  return out;
}

// Device-fallback path: Adhan (+ optional Sunrise) from the current location.
function buildDeviceItems(
  loc: { lat: number; lng: number },
  calcMethod: CalcMethod,
  asrSchool: AsrSchool,
  prefs: ProfileNotifPrefs,
  sunriseOn: boolean,
  localizer: { localize: NotifLocalizer; deviceTitle: string },
): ScheduledItem[] {
  const out: ScheduledItem[] = [];
  const now = Date.now();
  const sound: NonNullable<NotifPrefs['sound']> = prefs.sound ?? 'adhan';
  const { fromDate } = pickHorizonDates();
  const range = calculatePrayerTimesRange({
    lat: loc.lat,
    lng: loc.lng,
    calcMethod,
    asrSchool,
    startDate: fromDate,
    days: HORIZON_DAYS,
  });
  for (const day of range) {
    for (const p of DEVICE_PRAYERS) {
      const at = day.times[p];
      if (at.getTime() > now && deviceAdhanEnabled(prefs, p)) {
        out.push({
          id: buildId(DEVICE_SOURCE, day.date, p, 'adhan'),
          fireAt: at,
          title: localizer.deviceTitle,
          body: localizer.localize(p, 'adhan'),
          data: { source: 'device', prayer: p, kind: 'adhan', onDate: day.date },
          sound,
        });
      }
    }
    if (sunriseOn) {
      const sr = day.times.sunrise;
      if (sr.getTime() > now) {
        out.push({
          id: buildId(DEVICE_SOURCE, day.date, 'sunrise', 'sunrise'),
          fireAt: sr,
          title: localizer.deviceTitle,
          body: localizer.localize('sunrise', 'sunrise'),
          data: { source: 'device', prayer: 'sunrise', kind: 'sunrise', onDate: day.date },
          sound,
        });
      }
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

export type SyncMode = 'mosques-near' | 'mosques-degraded' | 'device' | 'none';

export type SyncResult = {
  scheduled: number;
  mosques: number;
  mode: SyncMode;
  skipped: 'no-permission' | 'web' | null;
};

export async function syncPrayerNotifications(userId: string): Promise<SyncResult> {
  if (Platform.OS === 'web') {
    return { scheduled: 0, mosques: 0, mode: 'none', skipped: 'web' };
  }
  const perm = await Notifications.getPermissionsAsync();
  if (perm.status !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    if (req.status !== 'granted') {
      return { scheduled: 0, mosques: 0, mode: 'none', skipped: 'no-permission' };
    }
  }

  await ensurePrayerChannel();

  // Inputs: joined mosques, profile calc/prefs, and the device's location.
  const plans = await loadJoinedMosques(userId);
  const settings = await loadProfilePrayerSettings(userId).catch((e) => {
    if (__DEV__) console.warn('[schedule-sync] profile load failed', e);
    return null;
  });
  const device = await getQuietDeviceLocation().catch(() => null);

  const prefs = settings?.prefs ?? DEFAULT_NOTIF_PREFS;
  const deviceCalc = settings?.calcMethod ?? 'muslim_world_league';
  const deviceAsr = settings?.asrSchool ?? 'standard';
  const radiusKm = prefs.radiusKm ?? DEFAULT_NEAR_RADIUS_KM;
  const sunriseOn = prefs.sunrise === true;

  // Which joined mosques are we physically near?
  const near = device
    ? plans.filter(
        (p) =>
          p.lat != null &&
          p.lng != null &&
          haversineKm(device.lat, device.lng, p.lat, p.lng) <= radiusKm,
      )
    : [];

  // Decide the active source.
  let mode: SyncMode;
  if (plans.length === 0) {
    mode = device ? 'device' : 'none';
  } else if (!device) {
    mode = 'mosques-degraded'; // can't gate without a location → keep all joined
  } else if (near.length > 0) {
    mode = 'mosques-near';
  } else {
    mode = 'device'; // joined mosques exist but we're not near any → fall back
  }

  // Always clear first so prefs / location changes take effect immediately.
  await cancelAllPrayerNotifications();

  if (mode === 'none') {
    return { scheduled: 0, mosques: 0, mode, skipped: null };
  }

  const localizer = await getNotifLocalizer();
  const perList: ScheduledItem[][] = [];
  const targetMosques: MosquePlan[] =
    mode === 'mosques-near' ? near : mode === 'mosques-degraded' ? plans : [];

  if (mode === 'device' && device) {
    perList.push(buildDeviceItems(device, deviceCalc, deviceAsr, prefs, sunriseOn, localizer).sort(byFireAt));
  } else {
    const { fromDate, toDate } = pickHorizonDates();
    for (const plan of targetMosques) {
      try {
        let entries = await fetchSchedule(plan.mosqueId, { fromDate, toDate });
        if (entries.length === 0) {
          // Cache empty (e.g. mosque just joined/created before the nightly
          // cron ran). Force a refresh so notifications don't wait until midnight.
          try {
            await refreshSchedule(plan.mosqueId, HORIZON_DAYS);
            entries = await fetchSchedule(plan.mosqueId, { fromDate, toDate });
          } catch (re) {
            if (__DEV__) console.warn('[schedule-sync] refresh failed for', plan.mosqueId, re);
          }
        }
        const items = buildItemsForMosque(plan, entries, localizer.localize);
        if (sunriseOn && plan.lat != null && plan.lng != null) {
          items.push(
            ...buildSunriseItems(
              plan.mosqueId,
              plan.mosqueName,
              { mosqueId: plan.mosqueId },
              plan.lat,
              plan.lng,
              plan.calcMethod,
              plan.asrSchool,
              plan.prefs.sound ?? 'adhan',
              localizer.localize,
            ),
          );
        }
        perList.push(items.sort(byFireAt));
      } catch (e) {
        if (__DEV__) console.warn('[schedule-sync] fetch failed for', plan.mosqueId, e);
        perList.push([]);
      }
    }
  }

  // Round-robin pick across sources until we hit MAX_SCHEDULED so the iOS
  // 64-pending limit doesn't favour whichever source sorted first.
  const picked: ScheduledItem[] = [];
  let cursor = 0;
  while (picked.length < MAX_SCHEDULED) {
    let added = false;
    for (let i = 0; i < perList.length && picked.length < MAX_SCHEDULED; i++) {
      const list = perList[i];
      if (cursor < list.length) {
        picked.push(list[cursor]);
        added = true;
      }
    }
    if (!added) break;
    cursor++;
  }

  await scheduleItems(picked);
  return { scheduled: picked.length, mosques: targetMosques.length, mode, skipped: null };
}

export async function cancelPrayerNotificationsForMosque(mosqueId: string): Promise<void> {
  await cancelAllPrayerNotifications(mosqueId);
}
