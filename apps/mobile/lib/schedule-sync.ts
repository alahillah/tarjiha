// Tarjiha — local notification scheduling for prayer times.
//
// For every mosque the user has joined, we pull the next 14 days from
// `prayer_schedule_cache` and register one local notification per
// (mosque, date, prayer, kind ∈ {adhan, iqamah}) using expo-notifications.
//
// Tags:
//   identifier: `tarjiha:prayer:<mosqueId>:<onDate>:<prayer>:<kind>`
//
// Sync runs on:
//   - app foreground / login
//   - successful join/leave
//   - admin edit (already triggers refreshSchedule on the server)
//
// We always cancel-then-reschedule for the affected mosques so prefs changes
// take effect immediately.

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { PrayerName } from '@tarjiha/core';
import { createI18n, resolveLocale, type Locale } from '@tarjiha/i18n';

import { fetchSchedule, refreshSchedule, type ScheduleEntry } from './schedule';
import { supabase } from './supabase';
import type { NotifPrefs, PrayerKey } from './mosques';

const TAG_PREFIX = 'tarjiha:prayer:';
const HORIZON_DAYS = 14;
const MAX_SCHEDULED = 60; // iOS allows 64 pending; leave a small buffer
const LOCALE_STORAGE_KEY = '@tarjiha/locale';

// Notification bodies are baked in at schedule time, so we resolve the user's
// chosen locale (the same key I18nProvider persists) and translate up-front.
type NotifLocalizer = (prayer: PrayerName, kind: Kind) => string;

let cachedLocalizer: { locale: Locale; localize: NotifLocalizer } | null = null;

async function getNotifLocalizer(): Promise<NotifLocalizer> {
  const stored = await AsyncStorage.getItem(LOCALE_STORAGE_KEY);
  const locale = resolveLocale(stored);
  if (!cachedLocalizer || cachedLocalizer.locale !== locale) {
    const t = createI18n({ locale }).getFixedT(locale, 'common');
    const localize: NotifLocalizer = (prayer, kind) =>
      t(kind === 'adhan' ? 'notifications.adhanBody' : 'notifications.iqamahBody', {
        prayer: t(`notifications.prayers.${prayer}`),
      });
    cachedLocalizer = { locale, localize };
  }
  return cachedLocalizer.localize;
}

type Kind = 'adhan' | 'iqamah';

function buildId(mosqueId: string, onDate: string, prayer: PrayerName, kind: Kind): string {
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

function prayerEnabled(prefs: NotifPrefs, prayer: PrayerName, kind: Kind): boolean {
  if (kind === 'adhan' && prefs.adhan === false) return false;
  if (kind === 'iqamah' && prefs.iqamah === false) return false;
  const per = prefs.perPrayer ?? {};
  // Default ON if not explicitly set to false
  if (per[prayer as PrayerKey] === false) return false;
  return true;
}

type MosquePlan = {
  mosqueId: string;
  mosqueName: string;
  prefs: NotifPrefs;
};

async function loadJoinedMosques(userId: string): Promise<MosquePlan[]> {
  type Row = {
    mosque_id: string;
    notif_prefs: NotifPrefs | null;
    mosques: { name: Record<string, string> | string | null } | null;
  };
  const { data, error } = await supabase
    .from('mosque_members')
    .select('mosque_id, notif_prefs, mosques(name)')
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
    };
  });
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
  mosques: number;
  skipped: 'no-permission' | 'web' | null;
};

export async function syncPrayerNotifications(userId: string): Promise<SyncResult> {
  if (Platform.OS === 'web') {
    return { scheduled: 0, mosques: 0, skipped: 'web' };
  }
  const perm = await Notifications.getPermissionsAsync();
  if (perm.status !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    if (req.status !== 'granted') {
      return { scheduled: 0, mosques: 0, skipped: 'no-permission' };
    }
  }

  await ensurePrayerChannel();

  const plans = await loadJoinedMosques(userId);
  if (plans.length === 0) {
    await cancelAllPrayerNotifications();
    return { scheduled: 0, mosques: 0, skipped: null };
  }

  await cancelAllPrayerNotifications();
  const { fromDate, toDate } = pickHorizonDates();
  const localize = await getNotifLocalizer();

  // Gather then cap total. Distribute fairly across mosques to avoid the
  // 64-pending iOS limit favouring whichever mosque sorted first.
  const perMosque: ScheduledItem[][] = [];
  for (const plan of plans) {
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
      perMosque.push(items);
    } catch (e) {
      if (__DEV__) console.warn('[schedule-sync] fetch failed for', plan.mosqueId, e);
      perMosque.push([]);
    }
  }

  // Round-robin pick until we hit MAX_SCHEDULED.
  const picked: ScheduledItem[] = [];
  let cursor = 0;
  while (picked.length < MAX_SCHEDULED) {
    let added = false;
    for (let i = 0; i < perMosque.length && picked.length < MAX_SCHEDULED; i++) {
      const list = perMosque[i];
      if (cursor < list.length) {
        picked.push(list[cursor]);
        added = true;
      }
    }
    if (!added) break;
    cursor++;
  }

  await scheduleItems(picked);
  return { scheduled: picked.length, mosques: plans.length, skipped: null };
}

export async function cancelPrayerNotificationsForMosque(mosqueId: string): Promise<void> {
  await cancelAllPrayerNotifications(mosqueId);
}
