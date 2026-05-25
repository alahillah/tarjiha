import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PrayerName } from '@tarjiha/core';

import { supabase } from './supabase';

export type ScheduleEntry = {
  mosqueId: string;
  onDate: string;        // YYYY-MM-DD (mosque-local)
  prayer: PrayerName;
  adhanAt: Date;         // UTC instant
  iqamahAt: Date | null;
  isOverride: boolean;
};

type Row = {
  mosque_id: string;
  on_date: string;
  prayer: PrayerName;
  adhan_at: string;
  iqamah_at: string | null;
  is_override: boolean;
};

function rowToEntry(r: Row): ScheduleEntry {
  return {
    mosqueId: r.mosque_id,
    onDate: r.on_date,
    prayer: r.prayer,
    adhanAt: new Date(r.adhan_at),
    iqamahAt: r.iqamah_at ? new Date(r.iqamah_at) : null,
    isOverride: r.is_override,
  };
}

const SCHEDULE_CACHE_PREFIX = 'tarjiha:schedule:v1:';
const cacheKey = (mosqueId: string) => `${SCHEDULE_CACHE_PREFIX}${mosqueId}`;

type CachedSchedule = { savedAt: number; rows: Row[] };

async function readCache(mosqueId: string): Promise<Row[] | null> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(mosqueId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedSchedule;
    return parsed.rows ?? null;
  } catch {
    return null;
  }
}

async function writeCache(mosqueId: string, rows: Row[]): Promise<void> {
  try {
    const payload: CachedSchedule = { savedAt: Date.now(), rows };
    await AsyncStorage.setItem(cacheKey(mosqueId), JSON.stringify(payload));
  } catch {
    /* ignore */
  }
}

function filterRange(rows: Row[], fromDate?: string, toDate?: string): Row[] {
  return rows.filter(
    (r) => (!fromDate || r.on_date >= fromDate) && (!toDate || r.on_date <= toDate),
  );
}

/**
 * Fetches the prayer schedule for a mosque from Supabase, caching the result
 * in AsyncStorage so subsequent reads (especially offline) work without a
 * network round-trip.
 *
 * Strategy:
 *  - Try network; on success refresh the cache (full window, not just the
 *    requested range) and return the filtered range.
 *  - On failure, fall back to the cached rows filtered to the requested range.
 */
export async function fetchSchedule(
  mosqueId: string,
  opts?: { fromDate?: string; toDate?: string },
): Promise<ScheduleEntry[]> {
  try {
    let q = supabase
      .from('prayer_schedule_cache')
      .select('mosque_id, on_date, prayer, adhan_at, iqamah_at, is_override')
      .eq('mosque_id', mosqueId)
      .order('on_date', { ascending: true })
      .order('adhan_at', { ascending: true });
    if (opts?.fromDate) q = q.gte('on_date', opts.fromDate);
    if (opts?.toDate) q = q.lte('on_date', opts.toDate);
    const { data, error } = await q;
    if (error) throw error;
    const rows = (data as Row[] | null) ?? [];
    // Merge into cache: keep any rows we already had outside the requested
    // window, replace rows inside the window with the fresh ones.
    const prev = (await readCache(mosqueId)) ?? [];
    const outside = filterRange(prev, undefined, opts?.fromDate).filter(
      (r) => !opts?.fromDate || r.on_date < opts.fromDate,
    );
    const after = filterRange(prev, opts?.toDate, undefined).filter(
      (r) => !opts?.toDate || r.on_date > opts.toDate,
    );
    const merged = [...outside, ...rows, ...after].sort((a, b) =>
      a.on_date === b.on_date ? a.adhan_at.localeCompare(b.adhan_at) : a.on_date.localeCompare(b.on_date),
    );
    void writeCache(mosqueId, merged);
    return rows.map(rowToEntry);
  } catch (err) {
    const cached = await readCache(mosqueId);
    if (cached) return filterRange(cached, opts?.fromDate, opts?.toDate).map(rowToEntry);
    throw err;
  }
}

// Trigger a synchronous schedule refresh for one mosque via the Edge Function.
// Useful right after an admin edits rules/overrides so the cache is fresh
// before the next nightly cron run.
export async function refreshSchedule(mosqueId: string, days = 14): Promise<void> {
  const { error } = await supabase.functions.invoke('prayer-scheduler', {
    body: { mosqueId, days },
  });
  if (error) throw error;
}
