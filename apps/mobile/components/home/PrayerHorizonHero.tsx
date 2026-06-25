import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useUnistyles } from 'react-native-unistyles';

import { Text } from '@tarjiha/ui';
import {
  calculatePrayerTimes,
  formatInTimezone,
  toHijri,
  type IqamahRule,
  type PrayerOverride,
} from '@tarjiha/core';

import { Gradient } from '@/components/ui/Gradient';
import { GirihMark } from '@/components/ui/GirihMark';
import { PressableScale } from '@/components/ui/PressableScale';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { usePrayerSchedule, type PrayerKey } from '@/hooks/use-prayer-schedule';
import type { PrayerCardInputs } from '@/hooks/use-prayer-source';
import { addDaysIso, localeTag, todayIsoInTimezone } from '@/lib/datetime';
import {
  previousBoundaryMs,
  resolveHomeContext,
  resolvePhase,
  ringProgress,
} from '@/lib/home-context';

// Text on the luminous gradient is always white; the hero's bottom scrim
// guarantees AA contrast across every day-phase blend.
const FG = '#ffffff';
const FG_DIM = 'rgba(255,255,255,0.82)';
const FG_FAINT = 'rgba(255,255,255,0.58)';
const RING_TRACK = 'rgba(255,255,255,0.22)';
const PILL_BG = 'rgba(255,255,255,0.16)';

const TIMELINE_KEYS: readonly PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

type Props = {
  card: PrayerCardInputs;
  iqamahRules?: readonly IqamahRule[];
  overrides?: readonly PrayerOverride[];
  /** Localized name of the active source (mosque or "My current location"). */
  sourceLabel: string;
  /** Device source while joined to mosques → travel affordances. */
  traveling: boolean;
  /** Navigate to the full Prayer detail screen. */
  onAllTimes: () => void;
};

/**
 * The Horizon hero — the smart "Now" module. A single living day-phase gradient
 * answers the one question that matters this moment (next prayer, or the live
 * adhan→iqamah window, Jumuʿah, post-Isha, or Ramadan iftar/suhoor), with the
 * animated countdown ring, a glanceable five-prayer timeline, the mosque/iqamah
 * line, and a tap-through to all times. Everything is rule-based and on-device.
 */
export function PrayerHorizonHero({
  card,
  iqamahRules,
  overrides,
  sourceLabel,
  traveling,
  onAllTimes,
}: Props) {
  const { t, i18n } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const router = useRouter();
  const reduced = useReducedMotion();
  const locale = localeTag(i18n.language);
  const tz = card.timezone;
  const isMosque = card.sourceMosqueId != null;

  const { now, rows, nextKey, nextRow } = usePrayerSchedule({
    lat: card.lat,
    lng: card.lng,
    timezone: card.timezone,
    calcMethod: card.calcMethod,
    asrSchool: card.asrSchool,
    iqamahRules,
    overrides,
  });

  const phase = useMemo(() => resolvePhase(now, rows), [now, rows]);

  const hijri = useMemo(() => toHijri(now, i18n.language || 'en'), [now, i18n.language]);

  // Only Ramadan's overnight Suhoor countdown needs tomorrow's exact Fajr.
  const tomorrowFajrAt = useMemo(() => {
    if (hijri.month !== 9) return null;
    const tomorrowIso = addDaysIso(todayIsoInTimezone(tz), 1);
    return calculatePrayerTimes({
      lat: card.lat,
      lng: card.lng,
      calcMethod: card.calcMethod,
      asrSchool: card.asrSchool,
      date: tomorrowIso,
    }).fajr;
  }, [hijri.month, tz, card.lat, card.lng, card.calcMethod, card.asrSchool]);

  const context = useMemo(
    () =>
      resolveHomeContext({
        now,
        rows,
        nextRow,
        traveling,
        hijriMonth: hijri.month,
        tomorrowFajrAt,
      }),
    [now, rows, nextRow, traveling, hijri.month, tomorrowFajrAt],
  );

  const nowMs = now.getTime();
  const fmtCountdown = (ms: number) => {
    const totalMin = Math.max(1, Math.floor(ms / 60000));
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return h > 0 ? t('times.durationHm', { h, m }) : t('times.durationM', { m });
  };

  // ----- Resolve the headline + ring per context -----
  type Headline = {
    eyebrow: string;
    title: string;
    subtitle: string | null;
    target: Date;
    ringStart: number | null;
    ringEnd: number | null;
  };

  let headline: Headline | null = null;
  if (context.mode === 'adhanWindow' && context.adhanWindow) {
    const w = context.adhanWindow;
    headline = {
      eyebrow: t('home.hero.now'),
      title: t(`times.prayers.${w.labelKey}`),
      subtitle: t('home.hero.adhanAt', { time: formatInTimezone(w.prayerAt, tz, locale) }),
      target: w.iqamahAt,
      ringStart: w.prayerAt.getTime(),
      ringEnd: w.iqamahAt.getTime(),
    };
  } else if (context.mode === 'ramadan' && context.ramadan) {
    const r = context.ramadan;
    const fajr = rows.find((x) => x.key === 'fajr')?.date ?? null;
    const maghrib = rows.find((x) => x.key === 'maghrib')?.date ?? null;
    if (r.sub === 'iftar') {
      headline = {
        eyebrow: t('home.hero.ramadan'),
        title: t('home.hero.iftar'),
        subtitle: t('home.hero.maghribAt', { time: formatInTimezone(r.targetAt, tz, locale) }),
        target: r.targetAt,
        ringStart: fajr ? fajr.getTime() : null,
        ringEnd: r.targetAt.getTime(),
      };
    } else {
      headline = {
        eyebrow: t('home.hero.ramadan'),
        title: t('home.hero.suhoor'),
        subtitle: t('home.hero.suhoorEndsAt', { time: formatInTimezone(r.targetAt, tz, locale) }),
        target: r.targetAt,
        ringStart: maghrib ? maghrib.getTime() : previousBoundaryMs(nowMs, rows),
        ringEnd: r.targetAt.getTime(),
      };
    }
  } else if (context.mode === 'postIsha' && context.postIsha) {
    headline = {
      eyebrow: t('home.hero.ishaComplete'),
      title: t('times.prayers.fajr'),
      subtitle: t('home.hero.atTime', { time: formatInTimezone(context.postIsha.fajrAt, tz, locale) }),
      target: context.postIsha.fajrAt,
      ringStart: previousBoundaryMs(nowMs, rows),
      ringEnd: context.postIsha.fajrAt.getTime(),
    };
  } else if (nextRow) {
    // normal + jumuah
    headline = {
      eyebrow: context.mode === 'jumuah' ? t('home.hero.jumuah') : t('times.nextPrayer'),
      title: t(`times.prayers.${nextRow.labelKey}`),
      subtitle: t('home.hero.atTime', { time: formatInTimezone(nextRow.date, tz, locale) }),
      target: nextRow.date,
      ringStart: previousBoundaryMs(nowMs, rows) ?? nextRow.date.getTime() - 6 * 3600_000,
      ringEnd: nextRow.date.getTime(),
    };
  }

  const progress = headline ? ringProgress(nowMs, headline.ringStart, headline.ringEnd) : 0;
  const countdownText = headline ? fmtCountdown(headline.target.getTime() - nowMs) : '';

  // ----- Bottom line (mosque / iqamah / travel) -----
  const iqamahDate = nextRow?.iqamah ?? null;
  let bottomLine: string;
  if (traveling) {
    bottomLine = t('home.hero.fromLocation');
  } else if (isMosque && iqamahDate) {
    const ms = iqamahDate.getTime() - nowMs;
    bottomLine =
      ms > 0 && ms < 3600_000
        ? t('home.hero.iqamahIn', { duration: fmtCountdown(ms), mosque: sourceLabel })
        : t('home.hero.iqamahAt', { time: formatInTimezone(iqamahDate, tz, locale), mosque: sourceLabel });
  } else if (isMosque) {
    bottomLine = sourceLabel;
  } else {
    bottomLine = t('home.basedOnDevice');
  }

  const activeKey: PrayerKey | null = nextKey ?? (nextRow?.tomorrow ? 'fajr' : null);

  const enter = (delay: number) =>
    reduced ? undefined : FadeInDown.duration(theme.motion.duration.slow).delay(delay);

  return (
    <Animated.View
      entering={reduced ? undefined : FadeIn.duration(theme.motion.duration.base)}
      style={[styles.shadow, { borderRadius: theme.radii.xl }]}
    >
      <View style={[styles.hero, { borderRadius: theme.radii.xl }]}>
        <Gradient
          colors={phase.gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {/* Scrim → white text stays AA across the whole gradient. */}
        <Gradient
          colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.34)']}
          start={{ x: 0, y: 0.2 }}
          end={{ x: 0, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {phase.stars ? <HeroConstellation /> : null}

        <View style={{ padding: 20, gap: 18 }}>
          {/* Greeting + Hijri date */}
          <Animated.View
            entering={enter(0)}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Text variant="label" style={{ color: FG_DIM }}>
              {t('home.greeting')}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <GirihMark size={13} color={FG_FAINT} opacity={0.9} />
              <Text variant="caption" style={{ color: FG_DIM }}>
                {`${hijri.day} ${hijri.monthName} ${hijri.year}`}
              </Text>
            </View>
          </Animated.View>

          {/* Headline + countdown ring */}
          {headline ? (
            <Animated.View
              entering={enter(60)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="label" style={{ color: FG_FAINT }}>
                  {headline.eyebrow}
                </Text>
                <Text variant="displayMd" style={{ color: FG }} numberOfLines={1}>
                  {headline.title}
                </Text>
                {headline.subtitle ? (
                  <Text variant="body" style={{ color: FG_DIM }}>
                    {headline.subtitle}
                  </Text>
                ) : null}
              </View>
              <ProgressRing
                progress={progress}
                size={108}
                strokeWidth={7}
                color={phase.accent}
                trackColor={RING_TRACK}
              >
                <View style={{ alignItems: 'center' }}>
                  <Text variant="headingMd" style={{ color: FG }}>
                    {countdownText}
                  </Text>
                  <Text variant="caption" style={{ color: FG_FAINT }}>
                    {t('home.hero.remaining')}
                  </Text>
                </View>
              </ProgressRing>
            </Animated.View>
          ) : null}

          {/* Five-prayer timeline */}
          <Animated.View
            entering={enter(120)}
            style={{ flexDirection: 'row', justifyContent: 'space-between' }}
          >
            {TIMELINE_KEYS.map((key) => {
              const row = rows.find((r) => r.key === key);
              if (!row) return null;
              const isActive = key === activeKey;
              const isPassed = row.date.getTime() <= nowMs && !isActive;
              const tint = isActive ? FG : isPassed ? FG_FAINT : FG_DIM;
              return (
                <View key={key} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
                  <View
                    style={{
                      width: isActive ? 7 : 5,
                      height: isActive ? 7 : 5,
                      borderRadius: 4,
                      backgroundColor: isActive ? phase.accent : tint,
                      opacity: isActive ? 1 : isPassed ? 0.7 : 0.85,
                    }}
                  />
                  <Text variant="caption" style={{ color: tint }} numberOfLines={1}>
                    {t(`times.prayers.${row.labelKey}`)}
                  </Text>
                  <Text
                    variant="caption"
                    style={{ color: tint, fontWeight: isActive ? '700' : '500' }}
                    numberOfLines={1}
                  >
                    {formatInTimezone(row.date, tz, locale)}
                  </Text>
                </View>
              );
            })}
          </Animated.View>

          {/* Mosque / travel line + All times */}
          <Animated.View
            entering={enter(160)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <MaterialIcons
                name={traveling ? 'my-location' : isMosque ? 'mosque' : 'place'}
                size={15}
                color={FG_FAINT}
              />
              <Text variant="caption" style={{ color: FG_DIM, flex: 1 }} numberOfLines={1}>
                {bottomLine}
              </Text>
            </View>

            {traveling ? (
              <PressableScale
                haptic="selection"
                onPress={() => router.push('/qibla')}
                accessibilityRole="button"
                accessibilityLabel={t('home.quickActions.qibla')}
                style={pillStyle}
              >
                <MaterialIcons name="explore" size={15} color={FG} />
                <Text variant="caption" style={{ color: FG, fontWeight: '600' }}>
                  {t('home.quickActions.qibla')}
                </Text>
              </PressableScale>
            ) : null}

            <PressableScale
              haptic="selection"
              onPress={onAllTimes}
              accessibilityRole="button"
              accessibilityLabel={t('home.hero.allTimes')}
              style={pillStyle}
            >
              <Text variant="caption" style={{ color: FG, fontWeight: '600' }}>
                {t('home.hero.allTimes')}
              </Text>
              <MaterialIcons name="chevron-right" size={16} color={FG} />
            </PressableScale>
          </Animated.View>
        </View>
      </View>
    </Animated.View>
  );
}

const pillStyle = {
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: 3,
  paddingVertical: 7,
  paddingHorizontal: 12,
  borderRadius: 999,
  backgroundColor: PILL_BG,
};

/** Faint girih constellation for the night/dawn/dusk phases. */
function HeroConstellation() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <GirihMark size={26} color="#ffffff" opacity={0.1} rotation={8} style={{ position: 'absolute', top: 14, right: 18 }} />
      <GirihMark size={14} color="#ffffff" opacity={0.14} style={{ position: 'absolute', top: 52, right: 64 }} />
      <GirihMark size={10} color="#ffffff" opacity={0.12} style={{ position: 'absolute', top: 30, left: 28 }} />
      <GirihMark size={18} color="#ffffff" opacity={0.08} rotation={20} style={{ position: 'absolute', bottom: 30, left: 16 }} />
      <GirihMark size={8} color="#ffffff" opacity={0.16} style={{ position: 'absolute', bottom: 64, right: 32 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  hero: {
    overflow: 'hidden',
    backgroundColor: '#0a3030',
  },
});
