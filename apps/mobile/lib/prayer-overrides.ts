import type { PrayerName, PrayerOverride } from '@tarjiha/core';

import { supabase } from './supabase';

type Row = {
  id: string;
  on_date: string;
  prayer: PrayerName;
  adhan_time: string | null;
  iqamah_time: string | null;
  note: Record<string, string> | null;
};

function rowToOverride(r: Row): PrayerOverride {
  return {
    id: r.id,
    onDate: r.on_date,
    prayer: r.prayer,
    adhanTime: r.adhan_time,
    iqamahTime: r.iqamah_time,
    note: r.note,
  };
}

export async function fetchPrayerOverrides(
  mosqueId: string,
  fromDate?: string,
): Promise<PrayerOverride[]> {
  let q = supabase
    .from('prayer_overrides')
    .select('id, on_date, prayer, adhan_time, iqamah_time, note')
    .eq('mosque_id', mosqueId)
    .order('on_date', { ascending: true });
  if (fromDate) q = q.gte('on_date', fromDate);
  const { data, error } = await q;
  if (error) throw error;
  return (data as Row[] | null)?.map(rowToOverride) ?? [];
}

export type UpsertOverrideInput = {
  id?: string;
  mosqueId: string;
  onDate: string;
  prayer: PrayerName;
  adhanTime?: string | null;
  iqamahTime?: string | null;
  note?: Record<string, string> | null;
};

export async function upsertPrayerOverride(input: UpsertOverrideInput): Promise<PrayerOverride> {
  const payload = {
    mosque_id: input.mosqueId,
    on_date: input.onDate,
    prayer: input.prayer,
    adhan_time: input.adhanTime?.trim() || null,
    iqamah_time: input.iqamahTime?.trim() || null,
    note: input.note ?? null,
  };
  const query = input.id
    ? supabase.from('prayer_overrides').update(payload).eq('id', input.id)
    : supabase
        .from('prayer_overrides')
        .upsert(payload, { onConflict: 'mosque_id,on_date,prayer' });
  const { data, error } = await query
    .select('id, on_date, prayer, adhan_time, iqamah_time, note')
    .single();
  if (error) throw error;
  return rowToOverride(data as Row);
}

export async function deletePrayerOverride(id: string): Promise<void> {
  const { error } = await supabase.from('prayer_overrides').delete().eq('id', id);
  if (error) throw error;
}
