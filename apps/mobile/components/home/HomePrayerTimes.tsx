import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import * as Localization from 'expo-localization';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import type { AsrSchool, CalcMethod, IqamahRule, PrayerOverride } from '@tarjiha/core';
import { Card, Stack, Text } from '@tarjiha/ui';

import { PrayerTimesCard } from '@/components/mosque/PrayerTimesCard';
import { useDeviceLocation } from '@/hooks/use-device-location';
import { useMyMosques } from '@/hooks/use-my-mosques';
import { useProfile } from '@/hooks/use-profile';
import { fetchIqamahRules } from '@/lib/iqamah';
import { fetchPrayerOverrides } from '@/lib/prayer-overrides';
import { pickLocalizedName, type MyMosque } from '@/lib/mosques';

const SOURCE_DEVICE = '__device__';

type Source =
  | { kind: 'mosque'; mosque: MyMosque }
  | { kind: 'device' };

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Home-tab prayer times. Tiers:
 *  - No joined mosques  → device-location calculated adhan times.
 *  - 1 joined mosque    → that mosque's adhan + iqamah (with overrides).
 *  - 2+ joined mosques  → primary mosque + switcher dropdown to pick another,
 *                         plus a "My current location" option for travel.
 */
export function HomePrayerTimes() {
  const { t, i18n } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const { profile } = useProfile();
  const { mosques, primary, selectPrimary } = useMyMosques();
  const { location, status, refresh } = useDeviceLocation();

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

  // Fetch mosque-specific iqamah rules + active overrides when source is a mosque.
  const [iqamahRules, setIqamahRules] = useState<IqamahRule[]>([]);
  const [overrides, setOverrides] = useState<PrayerOverride[]>([]);
  const sourceMosqueId = source.kind === 'mosque' ? source.mosque.id : null;
  useEffect(() => {
    if (!sourceMosqueId) {
      setIqamahRules([]);
      setOverrides([]);
      return;
    }
    let cancelled = false;
    const today = todayIso();
    Promise.all([
      fetchIqamahRules(sourceMosqueId).catch(() => [] as IqamahRule[]),
      fetchPrayerOverrides(sourceMosqueId, today).catch(() => [] as PrayerOverride[]),
    ]).then(([rules, ovs]) => {
      if (cancelled) return;
      setIqamahRules(rules);
      setOverrides(ovs);
    });
    return () => {
      cancelled = true;
    };
  }, [sourceMosqueId]);

  // ----- Loading / permission states (device source) -----
  if (source.kind === 'device') {
    if (status === 'requesting' && !location) {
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
  let sourceLabel: string;

  if (source.kind === 'mosque') {
    lat = source.mosque.lat;
    lng = source.mosque.lng;
    timezone = source.mosque.timezone;
    calcMethod = source.mosque.calcMethod as CalcMethod;
    asrSchool = source.mosque.asrSchool as AsrSchool;
    sourceLabel = pickLocalizedName(source.mosque.name, localeKey) || t('home.aMosque');
  } else {
    // device — we asserted location is non-null above
    lat = location!.lat;
    lng = location!.lng;
    timezone = deviceTz ?? profile?.timezone ?? 'UTC';
    sourceLabel = t('home.myLocation');
  }

  const handleSelect = async (id: string) => {
    setPickerOpen(false);
    if (id === SOURCE_DEVICE) {
      setOverrideSourceId(SOURCE_DEVICE);
      return;
    }
    // Persist primary-mosque choice when user explicitly picks one.
    setOverrideSourceId(id);
    await selectPrimary(id).catch(() => undefined);
  };

  const showSwitcher = mosques.length > 0;

  return (
    <Stack gap="xs">
      {showSwitcher ? (
        <Pressable
          onPress={() => setPickerOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={t('home.switchSource')}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingVertical: 4,
          }}
        >
          <Text variant="caption" color="textMuted">
            {t('home.showing')}
          </Text>
          <Text variant="caption" style={{ color: theme.colors.brand, fontWeight: '600' }}>
            {sourceLabel} {pickerOpen ? '▲' : '▼'}
          </Text>
        </Pressable>
      ) : (
        <Text variant="caption" color="textMuted">{t('home.basedOnDevice')}</Text>
      )}

      {pickerOpen && showSwitcher ? (
        <Card>
          <Stack gap="xs">
            {mosques.map((m) => {
              const label = pickLocalizedName(m.name, localeKey) || t('home.aMosque');
              const isActive = source.kind === 'mosque' && source.mosque.id === m.id;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => void handleSelect(m.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isActive }}
                  style={{
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    borderRadius: 10,
                    backgroundColor: isActive ? theme.colors.brandSoft : 'transparent',
                  }}
                >
                  <Text variant="body">🕌 {label}</Text>
                  {m.city ? (
                    <Text variant="caption" color="textMuted">{m.city}</Text>
                  ) : null}
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => void handleSelect(SOURCE_DEVICE)}
              accessibilityRole="radio"
              accessibilityState={{ selected: source.kind === 'device' }}
              style={{
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: 10,
                backgroundColor:
                  source.kind === 'device' ? theme.colors.brandSoft : 'transparent',
              }}
            >
              <Text variant="body">📍 {t('home.myLocation')}</Text>
              <Text variant="caption" color="textMuted">{t('home.useDeviceHint')}</Text>
            </Pressable>
          </Stack>
        </Card>
      ) : null}

      <PrayerTimesCard
        lat={lat}
        lng={lng}
        timezone={timezone}
        calcMethod={calcMethod}
        asrSchool={asrSchool}
        iqamahRules={source.kind === 'mosque' ? iqamahRules : undefined}
        overrides={source.kind === 'mosque' ? overrides : undefined}
      />
    </Stack>
  );
}
