/**
 * Shared types + defaults for the onboarding wizard. Each step commits its
 * slice to Supabase via useProfile().updateProfile; the final step also sets
 * onboarded_at.
 */
import type { Database } from '@tarjiha/supabase';

export type NotifPrefs = {
  adhan: boolean;
  iqamah: boolean;
  perPrayer: {
    fajr: boolean;
    dhuhr: boolean;
    asr: boolean;
    maghrib: boolean;
    isha: boolean;
    jumuah: boolean;
  };
  sound: 'adhan' | 'beep' | 'silent';
  /** Optional sunrise (shurūq) reminder — end of Fajr time. Off by default. */
  sunrise: boolean;
  /**
   * Distance (km) within which a joined mosque is considered "here": when the
   * device is inside this radius of a joined mosque we use that mosque's adhan +
   * iqamah; otherwise we fall back to prayer times computed from the device's
   * own location. Omitted → DEFAULT_NEAR_RADIUS_KM.
   */
  radiusKm?: number;
};

/** Default "you're at this mosque" radius (km) when prefs don't specify one. */
export const DEFAULT_NEAR_RADIUS_KM = 2;

export type CalcMethod = Database['public']['Enums']['calc_method'];
export type AsrSchool = Database['public']['Enums']['asr_school'];

export const DEFAULT_NOTIF_PREFS: NotifPrefs = {
  adhan: true,
  iqamah: true,
  perPrayer: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true, jumuah: true },
  sound: 'adhan',
  sunrise: false,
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
