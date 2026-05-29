import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Card, Stack, Text } from '@tarjiha/ui';
import {
  applyAdhanOverride,
  applyIqamahOverride,
  calculatePrayerTimes,
  computeIqamahUtc,
  findOverride,
  formatInTimezone,
  type AsrSchool,
  type CalcMethod,
  type DailyPrayerTimes,
  type IqamahRule,
  type PrayerName,
  type PrayerOverride,
} from '@tarjiha/core';

type Props = {
  lat: number;
  lng: number;
  timezone: string;
  calcMethod: CalcMethod;
  asrSchool: AsrSchool;
  fajrAngle?: number | null;
  ishaAngle?: number | null;
  iqamahRules?: ReadonlyArray<IqamahRule>;
  overrides?: ReadonlyArray<PrayerOverride>;
  onIqamahPress?: (prayer: PrayerName) => void;
};

type PrayerRow = {
  key: keyof DailyPrayerTimes;
  date: Date;
  iqamah: Date | null;
  overridden: boolean;
};

const PRAYER_ORDER: ReadonlyArray<keyof DailyPrayerTimes> = [
  'fajr',
  'sunrise',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

// Sunrise is not a prayer for Iqamah purposes.
const IQAMAH_PRAYERS: Record<string, PrayerName | undefined> = {
  fajr: 'fajr',
  dhuhr: 'dhuhr',
  asr: 'asr',
  maghrib: 'maghrib',
  isha: 'isha',
};

function todayIsoInTimezone(timezone: string): string {
  // YYYY-MM-DD in the mosque's local calendar day.
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function PrayerTimesCard(props: Props) {
  const { t, i18n } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const [now, setNow] = useState(() => new Date());
  const [infoOpen, setInfoOpen] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const localeTag = i18n.language === 'ar' ? 'ar' : i18n.language === 'ur' ? 'ur-PK' : 'en-GB';

  const { rows, nextKey } = useMemo(() => {
    const dateIso = todayIsoInTimezone(props.timezone);
    const times = calculatePrayerTimes({
      lat: props.lat,
      lng: props.lng,
      date: dateIso,
      calcMethod: props.calcMethod,
      asrSchool: props.asrSchool,
      fajrAngle: props.fajrAngle ?? undefined,
      ishaAngle: props.ishaAngle ?? undefined,
    });
    const rules = props.iqamahRules ?? [];
    const overrides = props.overrides ?? [];
    const rs: PrayerRow[] = PRAYER_ORDER.map((k) => {
      const baseAdhan = times[k];
      const iqamahKey = IQAMAH_PRAYERS[k];
      const ov = iqamahKey ? findOverride(overrides, iqamahKey, dateIso) : null;
      const adhan = iqamahKey
        ? applyAdhanOverride(ov, dateIso, props.timezone, baseAdhan)
        : baseAdhan;
      let iqamah: Date | null = null;
      if (iqamahKey) {
        const ruleIqamah = computeIqamahUtc({
          rules,
          prayer: iqamahKey,
          dateIso,
          adhanUtc: adhan,
          timezone: props.timezone,
        });
        iqamah = applyIqamahOverride(ov, dateIso, props.timezone, ruleIqamah);
      }
      return { key: k, date: adhan, iqamah, overridden: ov != null };
    });
    const n = rs.find((r) => r.date.getTime() > now.getTime())?.key ?? null;
    return { rows: rs, nextKey: n };
  }, [
    props.lat,
    props.lng,
    props.timezone,
    props.calcMethod,
    props.asrSchool,
    props.fajrAngle,
    props.ishaAngle,
    props.iqamahRules,
    props.overrides,
    now,
  ]);

  const hasIqamah = rows.some((r) => r.iqamah != null);
  const showIqamahColumn = hasIqamah || !!props.onIqamahPress;

  const nextRow = nextKey ? rows.find((r) => r.key === nextKey) ?? null : null;
  const nextCountdown = useMemo(() => {
    if (!nextRow) return null;
    const ms = nextRow.date.getTime() - now.getTime();
    if (ms <= 0) return null;
    const totalMin = Math.floor(ms / 60000);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return { h, m };
  }, [nextRow, now]);

  return (
    <Card>
      <Stack gap="md">
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text variant="headingMd">{t('times.title')}</Text>
          <Pressable
            onPress={() => setInfoOpen(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('times.info')}
          >
            <MaterialIcons
              name="info-outline"
              size={18}
              color={theme.colors.textMuted}
            />
          </Pressable>
        </View>

        {nextRow && nextCountdown ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingVertical: 10,
              paddingHorizontal: 12,
              borderRadius: 12,
              backgroundColor: theme.colors.brandSoft,
            }}
          >
            <MaterialIcons name="schedule" size={20} color={theme.colors.brand} />
            <View style={{ flex: 1 }}>
              <Text variant="caption" color="textMuted">
                {t('times.nextPrayer')}
              </Text>
              <Text variant="headingSm" style={{ color: theme.colors.brand }}>
                {t('times.nextIn', {
                  prayer: t(`times.prayers.${nextRow.key}`),
                  duration:
                    nextCountdown.h > 0
                      ? t('times.durationHm', { h: nextCountdown.h, m: nextCountdown.m })
                      : t('times.durationM', { m: nextCountdown.m }),
                })}
              </Text>
              {nextRow.iqamah ? (
                <Text variant="caption" style={{ color: theme.colors.brand }}>
                  {t('iqamah.iqamah')} · {formatInTimezone(nextRow.iqamah, props.timezone, localeTag)}
                </Text>
              ) : null}
            </View>
            <Text variant="body" style={{ color: theme.colors.brand, fontWeight: '600' }}>
              {formatInTimezone(nextRow.date, props.timezone, localeTag)}
            </Text>
          </View>
        ) : null}

        <Modal
          visible={infoOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setInfoOpen(false)}
        >
          <Pressable
            onPress={() => setInfoOpen(false)}
            style={{
              flex: 1,
              backgroundColor: theme.colors.overlay,
              justifyContent: 'center',
              alignItems: 'center',
              paddingHorizontal: 32,
            }}
          >
            <Pressable
              onPress={(e) => e.stopPropagation()}
              style={{
                backgroundColor: theme.colors.surface,
                borderRadius: 14,
                padding: 18,
                gap: 10,
                maxWidth: 340,
                width: '100%',
                shadowColor: '#000',
                shadowOpacity: 0.15,
                shadowRadius: 16,
                shadowOffset: { width: 0, height: 4 },
                elevation: 6,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text variant="headingSm">{t('times.info')}</Text>
                <Pressable
                  onPress={() => setInfoOpen(false)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('common:close', { defaultValue: 'Close' })}
                >
                  <MaterialIcons name="close" size={18} color={theme.colors.textMuted} />
                </Pressable>
              </View>
              <Text variant="caption" color="textMuted">
                {t('times.computed', {
                  method: t(`times.calcMethods.${props.calcMethod}`),
                  asr: t(`times.asrSchools.${props.asrSchool}`),
                })}
              </Text>
              <Text variant="caption" color="textMuted">
                {t('times.timezone', { tz: props.timezone })}
              </Text>
            </Pressable>
          </Pressable>
        </Modal>

        <Stack gap="xs">
          {showIqamahColumn ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 12,
                paddingBottom: 4,
              }}
            >
              <View style={{ flex: 1 }} />
              <Text
                variant="caption"
                color="textMuted"
                style={{ minWidth: 64, textAlign: 'right' }}
              >
                {t('iqamah.adhan')}
              </Text>
              <Text
                variant="caption"
                color="textMuted"
                style={{ minWidth: 64, textAlign: 'right', marginLeft: 16 }}
              >
                {t('iqamah.iqamah')}
              </Text>
            </View>
          ) : null}
          {rows.map((r) => {
            const isNext = r.key === nextKey;
            return (
              <View
                key={r.key}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 10,
                  backgroundColor: isNext ? theme.colors.brandSoft : 'transparent',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <Text variant={isNext ? 'headingSm' : 'body'}>
                    {t(`times.prayers.${r.key}`)}
                  </Text>
                  {isNext ? (
                    <View
                      style={{
                        paddingHorizontal: 6,
                        paddingVertical: 1,
                        borderRadius: 999,
                        backgroundColor: theme.colors.brand,
                      }}
                    >
                      <Text variant="caption" color="textOnBrand">
                        {t('times.next')}
                      </Text>
                    </View>
                  ) : null}
                  {r.overridden ? (
                    <View
                      style={{
                        paddingHorizontal: 6,
                        paddingVertical: 1,
                        borderRadius: 999,
                        backgroundColor: theme.colors.accentSoft,
                      }}
                    >
                      <Text variant="caption" color="text">
                        {t('overrides.badge')}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text variant={isNext ? 'headingSm' : 'body'} style={{ minWidth: 64, textAlign: 'right' }}>
                  {formatInTimezone(r.date, props.timezone, localeTag)}
                </Text>
                {showIqamahColumn ? (
                  (() => {
                    const iqamahKey = IQAMAH_PRAYERS[r.key];
                    const canTap = !!props.onIqamahPress && !!iqamahKey;
                    const label = r.iqamah
                      ? formatInTimezone(r.iqamah, props.timezone, localeTag)
                      : canTap
                        ? t('iqamah.setShort')
                        : t('iqamah.noRule');
                    const node = (
                      <Text
                        variant={isNext ? 'headingSm' : 'body'}
                        color={canTap && !r.iqamah ? 'brand' : 'textMuted'}
                        style={{ minWidth: 64, textAlign: 'right', marginLeft: 16 }}
                      >
                        {label}
                      </Text>
                    );
                    if (!canTap) return node;
                    return (
                      <Pressable
                        onPress={() => props.onIqamahPress!(iqamahKey!)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={t('iqamah.editAria', {
                          prayer: t(`times.prayers.${r.key}`),
                        })}
                      >
                        {node}
                      </Pressable>
                    );
                  })()
                ) : null}
              </View>
            );
          })}
        </Stack>
      </Stack>
    </Card>
  );
}
