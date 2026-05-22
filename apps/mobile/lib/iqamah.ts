import type { IqamahRule, PrayerName, IqamahMode } from '@tarjiha/core';

import { supabase } from './supabase';

export const PRAYER_NAMES: readonly PrayerName[] = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
  'jumuah',
] as const;

export const WEEKDAY_MASK_ALL = 127;
export const WEEKDAY_MASK_FRIDAY = 1 << 5; // bit 5 = Friday
export const WEEKDAY_MASK_WEEKDAYS = 0b0111110; // Mon..Fri
export const WEEKDAY_MASK_WEEKEND = 0b1000001; // Sun, Sat

type Row = {
  id: string;
  prayer: PrayerName;
  mode: IqamahMode;
  offset_minutes: number | null;
  fixed_time: string | null;
  weekday_mask: number;
  valid_from: string | null;
  valid_to: string | null;
  created_at: string;
};

function rowToRule(r: Row): IqamahRule {
  return {
    id: r.id,
    prayer: r.prayer,
    mode: r.mode,
    offsetMinutes: r.offset_minutes,
    fixedTime: r.fixed_time,
    weekdayMask: r.weekday_mask,
    validFrom: r.valid_from,
    validTo: r.valid_to,
    createdAt: r.created_at,
  };
}

export async function fetchIqamahRules(mosqueId: string): Promise<IqamahRule[]> {
  const { data, error } = await supabase
    .from('iqamah_rules')
    .select('id, prayer, mode, offset_minutes, fixed_time, weekday_mask, valid_from, valid_to, created_at')
    .eq('mosque_id', mosqueId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data as Row[] | null)?.map(rowToRule) ?? [];
}

export type UpsertIqamahRuleInput = {
  id?: string;
  mosqueId: string;
  prayer: PrayerName;
  mode: IqamahMode;
  offsetMinutes?: number | null;
  fixedTime?: string | null;
  weekdayMask?: number;
  validFrom?: string | null;
  validTo?: string | null;
  note?: string | null;
};

export async function upsertIqamahRule(input: UpsertIqamahRuleInput): Promise<IqamahRule> {
  const payload = {
    mosque_id: input.mosqueId,
    prayer: input.prayer,
    mode: input.mode,
    offset_minutes: input.mode === 'offset' ? input.offsetMinutes ?? null : null,
    fixed_time: input.mode === 'fixed' ? input.fixedTime ?? null : null,
    weekday_mask: input.weekdayMask ?? WEEKDAY_MASK_ALL,
    valid_from: input.validFrom ?? null,
    valid_to: input.validTo ?? null,
    note: input.note ?? null,
  };
  const query = input.id
    ? supabase.from('iqamah_rules').update(payload).eq('id', input.id)
    : supabase.from('iqamah_rules').insert(payload);
  const { data, error } = await query
    .select('id, prayer, mode, offset_minutes, fixed_time, weekday_mask, valid_from, valid_to, created_at')
    .single();
  if (error) throw error;
  return rowToRule(data as Row);
}

export async function deleteIqamahRule(id: string): Promise<void> {
  const { error } = await supabase.from('iqamah_rules').delete().eq('id', id);
  if (error) throw error;
}

export async function isMosqueAdmin(mosqueId: string, userId: string): Promise<boolean> {
  const { count, error } = await supabase
    .from('mosque_admins')
    .select('mosque_id', { count: 'exact', head: true })
    .eq('mosque_id', mosqueId)
    .eq('user_id', userId);
  if (error) throw error;
  return (count ?? 0) > 0;
}
