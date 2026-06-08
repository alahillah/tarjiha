/**
 * Shared types + defaults for the onboarding wizard. Each step commits its
 * slice to Supabase via useProfile().updateProfile; the final step also sets
 * onboarded_at.
 */
import type { Database } from '@tarjiha/supabase';

export type NotifPrefs = {
  adhan: boolean;
  iqamah: boolean;
  /** Sunrise (Shurūq) — marks the end of Fajr time. Not a prayer; no iqamah. */
  sunrise: boolean;
  perPrayer: {
    fajr: boolean;
    dhuhr: boolean;
    asr: boolean;
    maghrib: boolean;
    isha: boolean;
    jumuah: boolean;
  };
  sound: 'adhan' | 'beep' | 'silent';
};

export type CalcMethod = Database['public']['Enums']['calc_method'];
export type AsrSchool = Database['public']['Enums']['asr_school'];

export const DEFAULT_NOTIF_PREFS: NotifPrefs = {
  adhan: true,
  iqamah: true,
  sunrise: true,
  perPrayer: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true, jumuah: true },
  sound: 'adhan',
};

export const CALC_METHODS: CalcMethod[] = [
  'muslim_world_league',
  'north_america',
  'egyptian',
  'karachi',
  'umm_al_qura',
  'dubai',
  'qatar',
  'kuwait',
  'moonsighting_committee',
  'singapore',
  'turkey',
  'tehran',
];
