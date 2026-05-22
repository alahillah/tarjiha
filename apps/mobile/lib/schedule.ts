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

export async function fetchSchedule(
  mosqueId: string,
  opts?: { fromDate?: string; toDate?: string },
): Promise<ScheduleEntry[]> {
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
  return (data as Row[] | null)?.map(rowToEntry) ?? [];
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
