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
  isoDateToLocalKey,
  pickRuleFor,
  type AsrSchool,
  type CalcMethod,
  type DailyPrayerTimes,
  type IqamahRule,
  type PrayerName,
  type PrayerOverride,
} from '@tarjiha/core';

import { addDaysIso, localeTag, todayIsoInTimezone } from '@/lib/datetime';

type Props = {
  lat: number;
  lng: number;
  timezone: string;
  calcMethod: CalcMethod;
  asrSchool: AsrSchool;
  fajrAngle?: number | null;
  ishaAngle?: number | null;
  iqamahRules?: readonly IqamahRule[];
  overrides?: readonly PrayerOverride[];
  onIqamahPress?: (prayer: PrayerName) => void;
};

type PrayerRow = {
  key: keyof DailyPrayerTimes;
  /** Display label — 'jumuah' replaces 'dhuhr' on Fridays with Jumu'ah rules. */
  labelKey: keyof DailyPrayerTimes | 'jumuah';
  /** Which iqamah rule set this row reads/edits (undefined = sunrise). */
  iqamahKey: PrayerName | undefined;
  date: Date;
  iqamah: Date | null;
  overridden: boolean;
};

type NextInfo = PrayerRow & { tomorrow: boolean };

const PRAYER_ORDER: readonly (keyof DailyPrayerTimes)[] = [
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

export function PrayerTimesCard(props: Props) {
  const { t, i18n } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const [now, setNow] = useState(() => new Date());
  const [infoOpen, setInfoOpen] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const locale = localeTag(i18n.language);

  const { rows, nextKey, nextRow } = useMemo(() => {
    const dateIso = todayIsoInTimezone(props.timezone);
    const calcInput = {
      lat: props.lat,
      lng: props.lng,
      calcMethod: props.calcMethod,
      asrSchool: props.asrSchool,
      fajrAngle: props.fajrAngle ?? undefined,
      ishaAngle: props.ishaAngle ?? undefined,
    };
    const times = calculatePrayerTimes({ ...calcInput, date: dateIso });
    const rules = props.iqamahRules ?? [];
    const overrides = props.overrides ?? [];
    // Friday in the mosque's calendar: a Jumu'ah rule/override takes over the
    // Dhuhr row (label + iqamah). Without one, the regular Dhuhr rule applies.
    const localKey = isoDateToLocalKey(dateIso);
    const useJumuah =
      props.iqamahRules != null &&
      localKey.getUTCDay() === 5 &&
      (pickRuleFor(rules, 'jumuah', localKey) != null ||
        findOverride(overrides, 'jumuah', dateIso) != null);
    const rs: PrayerRow[] = PRAYER_ORDER.map((k) => {
      const baseAdhan = times[k];
      const iqamahKey = k === 'dhuhr' && useJumuah ? 'jumuah' : IQAMAH_PRAYERS[k];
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
      return {
        key: k,
        labelKey: iqamahKey === 'jumuah' ? 'jumuah' : k,
        iqamahKey,
        date: adhan,
        iqamah,
        overridden: ov != null,
      };
    });
    const todayNext = rs.find((r) => r.date.getTime() > now.getTime()) ?? null;
    let next: NextInfo | null = todayNext ? { ...todayNext, tomorrow: false } : null;
    if (!next) {
      // Everything today has passed (post-Isha) — count down to tomorrow's Fajr.
      const tomorrowIso = addDaysIso(dateIso, 1);
      const tTimes = calculatePrayerTimes({ ...calcInput, date: tomorrowIso });
      const ov = findOverride(overrides, 'fajr', tomorrowIso);
      const adhan = applyAdhanOverride(ov, tomorrowIso, props.timezone, tTimes.fajr);
      const ruleIqamah = computeIqamahUtc({
        rules,
        prayer: 'fajr',
        dateIso: tomorrowIso,
        adhanUtc: adhan,
        timezone: props.timezone,
      });
      next = {
        key: 'fajr',
        labelKey: 'fajr',
        iqamahKey: 'fajr',
        date: adhan,
        iqamah: applyIqamahOverride(ov, tomorrowIso, props.timezone, ruleIqamah),
        overridden: ov != null,
        tomorrow: true,
      };
    }
    return { rows: rs, nextKey: todayNext?.key ?? null, nextRow: next };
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

  const nextCountdown = useMemo(() => {
    if (!nextRow) return null;
    const ms = nextRow.date.getTime() - now.getTime();
    if (ms <= 0) return null;
    // Clamp to ≥1 so the banner never reads "in 0m" in the final minute.
    const totalMin = Math.max(1, Math.floor(ms / 60000));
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
                {nextRow.tomorrow
                  ? `${t('times.nextPrayer')} · ${t('times.tomorrow')}`
                  : t('times.nextPrayer')}
              </Text>
              <Text variant="headingSm" style={{ color: theme.colors.brand }}>
                {t('times.nextIn', {
                  prayer: t(`times.prayers.${nextRow.labelKey}`),
                  duration:
                    nextCountdown.h > 0
                      ? t('times.durationHm', { h: nextCountdown.h, m: nextCountdown.m })
                      : t('times.durationM', { m: nextCountdown.m }),
                })}
              </Text>
              {nextRow.iqamah ? (
                <Text variant="caption" style={{ color: theme.colors.brand }}>
                  {t('iqamah.iqamah')} · {formatInTimezone(nextRow.iqamah, props.timezone, locale)}
                </Text>
              ) : null}
            </View>
            <Text variant="body" style={{ color: theme.colors.brand, fontWeight: '600' }}>
              {formatInTimezone(nextRow.date, props.timezone, locale)}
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
                    {t(`times.prayers.${r.labelKey}`)}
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
                  {formatInTimezone(r.date, props.timezone, locale)}
                </Text>
                {showIqamahColumn ? (
                  (() => {
                    const canTap = !!props.onIqamahPress && !!r.iqamahKey;
                    const label = r.iqamah
                      ? formatInTimezone(r.iqamah, props.timezone, locale)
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
                        onPress={() => props.onIqamahPress!(r.iqamahKey!)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={t('iqamah.editAria', {
                          prayer: t(`times.prayers.${r.labelKey}`),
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
