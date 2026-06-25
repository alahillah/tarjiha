import { useCallback, useEffect, useMemo, useState } from 'react';
import * as Localization from 'expo-localization';
import { useTranslation } from 'react-i18next';

import type { AsrSchool, CalcMethod, IqamahRule, PrayerName, PrayerOverride } from '@tarjiha/core';

import { useDeviceLocation } from '@/hooks/use-device-location';
import { useProfile } from '@/hooks/use-profile';
import { fetchIqamahRules, isMosqueAdmin } from '@/lib/iqamah';
import { fetchPrayerOverrides } from '@/lib/prayer-overrides';
import { todayIsoInTimezone } from '@/lib/datetime';
import { pickLocalizedName, type MyMosque } from '@/lib/mosques';
import { useSourceOverride } from '@/lib/prayer-source-store';
import { supabase } from '@/lib/supabase';

export const SOURCE_DEVICE = '__device__';

export type PrayerSource =
  | { kind: 'mosque'; mosque: MyMosque }
  | { kind: 'device' };

/** What to render before a usable card can be shown. */
export type SourcePhase =
  | 'loadingMosques'
  | 'locating'
  | 'denied'
  | 'unavailable'
  | 'hidden'
  | 'ready';

export type PrayerCardInputs = {
  lat: number;
  lng: number;
  timezone: string;
  calcMethod: CalcMethod;
  asrSchool: AsrSchool;
  /** Non-null only when the active source is a mosque (drives rules/overrides). */
  sourceMosqueId: string | null;
  sourceMosqueTz: string | null;
};

export type PrayerSourceInput = {
  mosques: MyMosque[];
  primary: MyMosque | null;
  mosquesReady: boolean;
  selectPrimary: (mosqueId: string | null) => Promise<void>;
  refreshToken?: number;
};

export type PrayerSourceController = {
  phase: SourcePhase;
  retryLocation: () => void;
  source: PrayerSource;
  /** Resolved calc inputs when `phase === 'ready'`, else null. */
  card: PrayerCardInputs | null;

  iqamahRules: IqamahRule[];
  overrides: PrayerOverride[];
  canQuickEditIqamah: boolean;
  quickEditPrayer: PrayerName | null;
  setQuickEditPrayer: (p: PrayerName | null) => void;
  applySavedRule: (saved: IqamahRule) => void;

  // Source switcher
  mosques: MyMosque[];
  showSwitcher: boolean;
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
  selectSource: (id: string) => Promise<void>;
  activeId: string;
  sourceLabel: string;
};

/**
 * Resolves which prayer-time source is active (primary mosque, an explicitly
 * picked mosque, or the device GPS for travel) and fetches that mosque's iqamah
 * rules + active overrides. Extracted verbatim from the Home prayer card so the
 * Horizon host and the Prayer detail screen share one fetch + switcher, never
 * duplicating it.
 */
export function usePrayerSource({
  mosques,
  primary,
  mosquesReady,
  selectPrimary,
  refreshToken,
}: PrayerSourceInput): PrayerSourceController {
  const { t, i18n } = useTranslation('mosque');
  const { profile } = useProfile();

  // User can override the active source per-session via the switcher;
  // defaults to the primary mosque (or device if none). Shared across the
  // Home hero and Prayer detail via a session store so they stay in sync.
  const [overrideSourceId, setOverrideSourceId] = useSourceOverride();
  const [pickerOpen, setPickerOpen] = useState(false);

  const source: PrayerSource = useMemo(() => {
    if (overrideSourceId === SOURCE_DEVICE) return { kind: 'device' };
    const explicit = overrideSourceId
      ? mosques.find((m) => m.id === overrideSourceId)
      : null;
    if (explicit) return { kind: 'mosque', mosque: explicit };
    if (primary) return { kind: 'mosque', mosque: primary };
    return { kind: 'device' };
  }, [overrideSourceId, primary, mosques]);

  // Only touch GPS/permissions when the device is actually the active source —
  // mosque-followers should never see an unexplained location prompt. Waiting
  // for mosquesReady avoids prompting during the initial mosques fetch (when
  // `mosques` is still empty and the source temporarily resolves to device).
  const deviceSourceActive = mosquesReady && source.kind === 'device';
  const { location, status, refresh } = useDeviceLocation(deviceSourceActive);

  // Fetch mosque-specific iqamah rules + active overrides when source is a mosque.
  const [iqamahRules, setIqamahRules] = useState<IqamahRule[]>([]);
  const [overrides, setOverrides] = useState<PrayerOverride[]>([]);
  const [canQuickEditIqamah, setCanQuickEditIqamah] = useState(false);
  const [quickEditPrayer, setQuickEditPrayer] = useState<PrayerName | null>(null);
  const sourceMosqueId = source.kind === 'mosque' ? source.mosque.id : null;
  const sourceMosqueTz = source.kind === 'mosque' ? source.mosque.timezone : null;
  useEffect(() => {
    if (!sourceMosqueId) {
      setIqamahRules([]);
      setOverrides([]);
      setCanQuickEditIqamah(false);
      return;
    }
    let cancelled = false;
    // Overrides are keyed to the mosque's calendar day, which can differ from
    // the device's (e.g. traveling). Resolve "today" in the mosque timezone.
    const today = todayIsoInTimezone(sourceMosqueTz ?? 'UTC');
    (async () => {
      const [rules, ovs, authRes, mosqueRes] = await Promise.all([
        fetchIqamahRules(sourceMosqueId).catch(() => [] as IqamahRule[]),
        fetchPrayerOverrides(sourceMosqueId, today).catch(() => [] as PrayerOverride[]),
        supabase.auth.getUser(),
        supabase
          .from('mosques')
          .select('claim_status')
          .eq('id', sourceMosqueId)
          .maybeSingle(),
      ]);
      if (cancelled) return;
      setIqamahRules(rules);
      setOverrides(ovs);
      const verified = (mosqueRes.data?.claim_status as string | undefined) === 'verified';
      const uid = authRes.data.user?.id;
      if (verified && uid) {
        const admin = await isMosqueAdmin(sourceMosqueId, uid).catch(() => false);
        if (!cancelled) setCanQuickEditIqamah(admin);
      } else {
        setCanQuickEditIqamah(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sourceMosqueId, sourceMosqueTz, refreshToken]);

  const applySavedRule = useCallback((saved: IqamahRule) => {
    setIqamahRules((prev) => {
      const without = prev.filter((r) => r.id !== saved.id);
      return [...without, saved];
    });
  }, []);

  const selectSource = useCallback(
    async (id: string) => {
      setPickerOpen(false);
      if (id === SOURCE_DEVICE) {
        setOverrideSourceId(SOURCE_DEVICE);
        return;
      }
      setOverrideSourceId(id);
      // Persist primary-mosque choice when user explicitly picks one.
      await selectPrimary(id).catch(() => undefined);
    },
    [selectPrimary],
  );

  // ----- Resolve the render phase + card inputs -----
  const localeKey = i18n.language || 'en';
  const deviceTz = Localization.getCalendars()[0]?.timeZone ?? null;

  let phase: SourcePhase = 'ready';
  let card: PrayerCardInputs | null = null;

  if (!mosquesReady && source.kind === 'device') {
    phase = 'loadingMosques';
  } else if (source.kind === 'device') {
    if ((status === 'idle' || status === 'requesting') && !location) {
      phase = 'locating';
    } else if (!location && status === 'denied') {
      phase = 'denied';
    } else if (!location && status === 'unavailable') {
      phase = 'unavailable';
    } else if (!location) {
      phase = 'hidden';
    }
  }

  if (phase === 'ready') {
    if (source.kind === 'mosque') {
      card = {
        lat: source.mosque.lat,
        lng: source.mosque.lng,
        timezone: source.mosque.timezone,
        calcMethod: source.mosque.calcMethod as CalcMethod,
        asrSchool: source.mosque.asrSchool as AsrSchool,
        sourceMosqueId: source.mosque.id,
        sourceMosqueTz: source.mosque.timezone,
      };
    } else if (location) {
      card = {
        lat: location.lat,
        lng: location.lng,
        timezone: deviceTz ?? profile?.timezone ?? 'UTC',
        calcMethod: (profile?.calc_method ?? 'muslim_world_league') as CalcMethod,
        asrSchool: (profile?.asr_school ?? 'standard') as AsrSchool,
        sourceMosqueId: null,
        sourceMosqueTz: null,
      };
    } else {
      phase = 'hidden';
    }
  }

  const sourceLabel =
    source.kind === 'mosque'
      ? pickLocalizedName(source.mosque.name, localeKey) || t('home.aMosque')
      : t('home.myLocation');

  const showSwitcher = mosques.length > 0;
  const activeId = source.kind === 'mosque' ? source.mosque.id : SOURCE_DEVICE;

  return {
    phase,
    retryLocation: () => void refresh(),
    source,
    card,
    iqamahRules,
    overrides,
    canQuickEditIqamah,
    quickEditPrayer,
    setQuickEditPrayer,
    applySavedRule,
    mosques,
    showSwitcher,
    pickerOpen,
    setPickerOpen,
    selectSource,
    activeId,
    sourceLabel,
  };
}
