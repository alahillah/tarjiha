import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Localization from 'expo-localization';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';

import type { AsrSchool, CalcMethod, IqamahRule, PrayerName, PrayerOverride } from '@tarjiha/core';
import { Card, Stack, Text } from '@tarjiha/ui';

import { PrayerTimesCard } from '@/components/mosque/PrayerTimesCard';
import { QuickIqamahSheet } from '@/components/mosque/QuickIqamahSheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { useDeviceLocation } from '@/hooks/use-device-location';
import { useProfile } from '@/hooks/use-profile';
import { fetchIqamahRules, isMosqueAdmin } from '@/lib/iqamah';
import { fetchPrayerOverrides } from '@/lib/prayer-overrides';
import { todayIsoInTimezone } from '@/lib/datetime';
import { pickLocalizedName, type MyMosque } from '@/lib/mosques';
import { supabase } from '@/lib/supabase';

const SOURCE_DEVICE = '__device__';

type Source =
  | { kind: 'mosque'; mosque: MyMosque }
  | { kind: 'device' };

type Props = {
  /** Joined mosques (owned by the Home screen so it's fetched once). */
  mosques: MyMosque[];
  /** Currently selected primary mosque, or null. */
  primary: MyMosque | null;
  /** True once the first mosque fetch has resolved (stays true afterwards). */
  mosquesReady: boolean;
  /** Persist a new primary-mosque choice. */
  selectPrimary: (mosqueId: string | null) => Promise<void>;
  /** Bumped by pull-to-refresh to re-fetch iqamah rules + overrides. */
  refreshToken?: number;
};

/**
 * Home-tab prayer times. Tiers:
 *  - No joined mosques  → device-location calculated adhan times.
 *  - 1 joined mosque    → that mosque's adhan + iqamah (with overrides).
 *  - 2+ joined mosques  → primary mosque + switcher dropdown to pick another,
 *                         plus a "My current location" option for travel.
 */
export function HomePrayerTimes({ mosques, primary, mosquesReady, selectPrimary, refreshToken }: Props) {
  const { t, i18n } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();

  // User can override the active source per-session via the switcher;
  // defaults to the primary mosque (or device if none).
  const [overrideSourceId, setOverrideSourceId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const source: Source = useMemo(() => {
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

  // ----- Loading / permission states -----
  if (!mosquesReady && source.kind === 'device') {
    // Don't flash the device-location card while we don't yet know whether
    // the user has a mosque; cached mosques usually resolve in <100ms.
    return (
      <Card>
        <Stack gap="md">
          <Skeleton width="45%" height={18} />
          <Skeleton width="100%" height={52} radius={12} />
          <Skeleton width="100%" height={120} radius={12} />
        </Stack>
      </Card>
    );
  }
  if (source.kind === 'device') {
    if ((status === 'idle' || status === 'requesting') && !location) {
      return (
        <Card>
          <Stack gap="xs">
            <Text variant="headingMd">{t('home.myPrayerTimes')}</Text>
            <Text variant="caption" color="textMuted">{t('home.locating')}</Text>
          </Stack>
        </Card>
      );
    }
    if (!location && (status === 'denied' || status === 'unavailable')) {
      const message =
        status === 'denied' ? t('home.locationDenied') : t('home.locationUnavailable');
      return (
        <Pressable onPress={() => void refresh()} accessibilityRole="button">
          <Card>
            <Stack gap="xs">
              <Text variant="headingMd">{t('home.myPrayerTimes')}</Text>
              <Text variant="caption" color="textMuted">{message}</Text>
              <View style={{ height: 4 }} />
              <Text variant="body" style={{ color: theme.colors.brand }}>
                {t('home.locationDeniedAction')}
              </Text>
            </Stack>
          </Card>
        </Pressable>
      );
    }
    if (!location) return null;
  }

  // ----- Compute card inputs -----
  const deviceTz = Localization.getCalendars()[0]?.timeZone ?? null;
  const localeKey = i18n.language || 'en';

  let lat: number;
  let lng: number;
  let timezone: string;
  let calcMethod: CalcMethod = (profile?.calc_method ?? 'muslim_world_league') as CalcMethod;
  let asrSchool: AsrSchool = (profile?.asr_school ?? 'standard') as AsrSchool;

  if (source.kind === 'mosque') {
    lat = source.mosque.lat;
    lng = source.mosque.lng;
    timezone = source.mosque.timezone;
    calcMethod = source.mosque.calcMethod as CalcMethod;
    asrSchool = source.mosque.asrSchool as AsrSchool;
  } else {
    // device — we asserted location is non-null above
    lat = location!.lat;
    lng = location!.lng;
    timezone = deviceTz ?? profile?.timezone ?? 'UTC';
  }

  const sourceLabel =
    source.kind === 'mosque'
      ? pickLocalizedName(source.mosque.name, localeKey) || t('home.aMosque')
      : t('home.myLocation');

  const handleSelect = async (id: string) => {
    setPickerOpen(false);
    if (id === SOURCE_DEVICE) {
      setOverrideSourceId(SOURCE_DEVICE);
      return;
    }
    setOverrideSourceId(id);
    // Persist primary-mosque choice when user explicitly picks one.
    await selectPrimary(id).catch(() => undefined);
  };

  const showSwitcher = mosques.length > 0;
  const activeId = source.kind === 'mosque' ? source.mosque.id : SOURCE_DEVICE;

  return (
    <Stack gap="xs">
      {showSwitcher ? (
        <Pressable
          onPress={() => setPickerOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t('home.switchSource')}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingVertical: 4,
          }}
        >
          <Text variant="caption" color="textMuted">
            {t('home.showing')}
          </Text>
          <Text variant="caption" style={{ color: theme.colors.brand, fontWeight: '600', marginLeft: 4 }}>
            {sourceLabel}
          </Text>
          <MaterialIcons
            name="expand-more"
            size={18}
            color={theme.colors.brand}
            style={{ marginLeft: -2 }}
          />
        </Pressable>
      ) : (
        <Text variant="caption" color="textMuted">{t('home.basedOnDevice')}</Text>
      )}

      <Modal
        visible={pickerOpen && showSwitcher}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable
          onPress={() => setPickerOpen(false)}
          style={{
            flex: 1,
            backgroundColor: theme.colors.overlay,
            justifyContent: 'flex-end',
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              backgroundColor: theme.colors.surface,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              paddingHorizontal: 16,
              paddingTop: 12,
              paddingBottom: Math.max(32, insets.bottom + 16),
              gap: 8,
            }}
          >
            <View
              style={{
                alignSelf: 'center',
                width: 36,
                height: 4,
                borderRadius: 2,
                backgroundColor: theme.colors.border,
                marginBottom: 12,
              }}
            />
            <Text variant="headingSm" style={{ marginBottom: 4 }}>
              {t('home.switchSource')}
            </Text>
            {mosques.map((m) => {
              const label = pickLocalizedName(m.name, localeKey) || t('home.aMosque');
              const isActive = activeId === m.id;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => void handleSelect(m.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isActive }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 14,
                    paddingHorizontal: 14,
                    borderRadius: 12,
                    backgroundColor: isActive ? theme.colors.brandSoft : 'transparent',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <MaterialIcons name="mosque" size={22} color={theme.colors.text} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="body">{label}</Text>
                      {m.city ? (
                        <Text variant="caption" color="textMuted">{m.city}</Text>
                      ) : null}
                    </View>
                  </View>
                  {isActive ? (
                    <MaterialIcons name="check" size={20} color={theme.colors.brand} />
                  ) : null}
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => void handleSelect(SOURCE_DEVICE)}
              accessibilityRole="radio"
              accessibilityState={{ selected: activeId === SOURCE_DEVICE }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 14,
                paddingHorizontal: 14,
                borderRadius: 12,
                backgroundColor:
                  activeId === SOURCE_DEVICE ? theme.colors.brandSoft : 'transparent',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <MaterialIcons name="my-location" size={22} color={theme.colors.text} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="body">{t('home.myLocation')}</Text>
                  <Text variant="caption" color="textMuted">{t('home.useDeviceHint')}</Text>
                </View>
              </View>
              {activeId === SOURCE_DEVICE ? (
                <MaterialIcons name="check" size={20} color={theme.colors.brand} />
              ) : null}
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <PrayerTimesCard
        lat={lat}
        lng={lng}
        timezone={timezone}
        calcMethod={calcMethod}
        asrSchool={asrSchool}
        iqamahRules={source.kind === 'mosque' ? iqamahRules : undefined}
        overrides={source.kind === 'mosque' ? overrides : undefined}
        onIqamahPress={
          source.kind === 'mosque' && canQuickEditIqamah
            ? (p) => setQuickEditPrayer(p)
            : undefined
        }
      />

      {sourceMosqueId && canQuickEditIqamah ? (
        <QuickIqamahSheet
          mosqueId={sourceMosqueId}
          prayer={quickEditPrayer}
          rules={iqamahRules}
          onClose={() => setQuickEditPrayer(null)}
          onSaved={(saved) => {
            setIqamahRules((prev) => {
              const without = prev.filter((r) => r.id !== saved.id);
              return [...without, saved];
            });
          }}
        />
      ) : null}
    </Stack>
  );
}
