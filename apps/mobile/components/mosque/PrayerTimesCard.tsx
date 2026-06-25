import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Card, Stack, Text } from '@tarjiha/ui';
import {
  formatInTimezone,
  type AsrSchool,
  type CalcMethod,
  type IqamahRule,
  type PrayerName,
  type PrayerOverride,
} from '@tarjiha/core';

import { usePrayerSchedule } from '@/hooks/use-prayer-schedule';
import { localeTag } from '@/lib/datetime';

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

export function PrayerTimesCard(props: Props) {
  const { t, i18n } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const [infoOpen, setInfoOpen] = useState(false);

  const locale = localeTag(i18n.language);

  // Single source of truth for the schedule — identical output to the Horizon
  // hero, which consumes the same hook.
  const { rows, nextKey, nextRow, nextCountdown } = usePrayerSchedule({
    lat: props.lat,
    lng: props.lng,
    timezone: props.timezone,
    calcMethod: props.calcMethod,
    asrSchool: props.asrSchool,
    fajrAngle: props.fajrAngle,
    ishaAngle: props.ishaAngle,
    iqamahRules: props.iqamahRules,
    overrides: props.overrides,
  });

  const hasIqamah = rows.some((r) => r.iqamah != null);
  const showIqamahColumn = hasIqamah || !!props.onIqamahPress;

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
