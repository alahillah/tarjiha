import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Card, Stack, Text } from '@tarjiha/ui';
import {
  calculatePrayerTimes,
  formatInTimezone,
  type AsrSchool,
  type CalcMethod,
  type DailyPrayerTimes,
} from '@tarjiha/core';

type Props = {
  lat: number;
  lng: number;
  timezone: string;
  calcMethod: CalcMethod;
  asrSchool: AsrSchool;
  fajrAngle?: number | null;
  ishaAngle?: number | null;
};

type PrayerRow = { key: keyof DailyPrayerTimes; date: Date };

const PRAYER_ORDER: ReadonlyArray<keyof DailyPrayerTimes> = [
  'fajr',
  'sunrise',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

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
    const rs: PrayerRow[] = PRAYER_ORDER.map((k) => ({ key: k, date: times[k] }));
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
    now,
  ]);

  return (
    <Card>
      <Stack gap="md">
        <Stack gap="xs">
          <Text variant="headingMd">{t('times.title')}</Text>
          <Text variant="caption">
            {t('times.computed', {
              method: t(`times.calcMethods.${props.calcMethod}`),
              asr: t(`times.asrSchools.${props.asrSchool}`),
            })}
          </Text>
          <Text variant="caption">{t('times.timezone', { tz: props.timezone })}</Text>
        </Stack>

        <Stack gap="xs">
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
                </View>
                <Text variant={isNext ? 'headingSm' : 'body'}>
                  {formatInTimezone(r.date, props.timezone, localeTag)}
                </Text>
              </View>
            );
          })}
        </Stack>
      </Stack>
    </Card>
  );
}
