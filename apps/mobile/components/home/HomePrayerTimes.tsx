import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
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

  const handleSelect = async (id: string) => {
    if (id === SOURCE_DEVICE) {
      setOverrideSourceId(SOURCE_DEVICE);
      return;
    }
    setOverrideSourceId(id);
    // Persist primary-mosque choice when user explicitly picks one.
    await selectPrimary(id).catch(() => undefined);
  };

  const showSwitcher = mosques.length > 0;

  type Chip = { id: string; emoji: string; label: string; subtitle?: string };
  const chips: Chip[] = [
    ...mosques.map((m) => ({
      id: m.id,
      emoji: '🕌',
      label: pickLocalizedName(m.name, localeKey) || t('home.aMosque'),
      subtitle: m.city ?? undefined,
    })),
    {
      id: SOURCE_DEVICE,
      emoji: '📍',
      label: t('home.myLocation'),
    },
  ];
  const activeId = source.kind === 'mosque' ? source.mosque.id : SOURCE_DEVICE;

  return (
    <Stack gap="xs">
      {showSwitcher ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 4, paddingHorizontal: 2 }}
          accessibilityRole="tablist"
        >
          {chips.map((c) => {
            const isActive = c.id === activeId;
            return (
              <Pressable
                key={c.id}
                onPress={() => void handleSelect(c.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={c.label}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: isActive ? theme.colors.brand : theme.colors.brandSoft,
                  borderWidth: 1,
                  borderColor: isActive ? theme.colors.brand : 'transparent',
                  maxWidth: 220,
                }}
              >
                <Text
                  variant="caption"
                  color={isActive ? 'textOnBrand' : 'text'}
                  numberOfLines={1}
                  style={{ fontWeight: '600' }}
                >
                  {c.emoji} {c.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <Text variant="caption" color="textMuted">{t('home.basedOnDevice')}</Text>
      )}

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
