import { useMemo } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Stack, Text } from '@tarjiha/ui';
import { toHijri } from '@tarjiha/core';

import { PressableScale } from '@/components/ui/PressableScale';

type IconName = keyof typeof MaterialIcons.glyphMap;

type Action = {
  key: string;
  labelKey: string;
  icon: IconName;
  href: '/quran' | '/adhkar' | '/qibla';
  /** Gold medallion to surface a time-sensitive (Friday/Ramadan) suggestion. */
  accent?: boolean;
};

/**
 * Lean, contextual quick actions. The first tile adapts on-device: Surah
 * Al-Kahf on Fridays, tonight's reading in Ramadan, otherwise the Quran.
 * No deen-dashboard clutter — three calm tiles with brand medallions, a press
 * spring, haptics, and a staggered entrance.
 */
export function QuickActions() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const router = useRouter();
  const reduced = useReducedMotion();

  const actions = useMemo<Action[]>(() => {
    const now = new Date();
    const isFriday = now.getDay() === 5;
    const isRamadan = toHijri(now).month === 9;

    const first: Action = isRamadan
      ? { key: 'ramadanReading', labelKey: 'home.quickActions.ramadanReading', icon: 'nightlight-round', href: '/quran', accent: true }
      : isFriday
        ? { key: 'kahf', labelKey: 'home.quickActions.kahf', icon: 'menu-book', href: '/quran', accent: true }
        : { key: 'quran', labelKey: 'home.quickActions.quran', icon: 'menu-book', href: '/quran' };

    return [
      first,
      { key: 'adhkar', labelKey: 'home.quickActions.adhkar', icon: 'auto-stories', href: '/adhkar' },
      { key: 'qibla', labelKey: 'home.quickActions.qibla', icon: 'explore', href: '/qibla' },
    ];
  }, []);

  return (
    <Stack gap="sm">
      <Text variant="headingSm">{t('home.quickActions.title')}</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {actions.map((a, i) => {
          const medallionBg = a.accent ? theme.colors.accentSoft : theme.colors.brandSoft;
          const iconColor = a.accent ? theme.colors.accent : theme.colors.brand;
          return (
            <Animated.View
              key={a.key}
              entering={reduced ? undefined : FadeInDown.duration(theme.motion.duration.base).delay(i * 60)}
              style={{ flex: 1 }}
            >
              <PressableScale
                onPress={() => router.push(a.href)}
                accessibilityRole="button"
                accessibilityLabel={t(a.labelKey)}
                style={{
                  aspectRatio: 1,
                  backgroundColor: theme.colors.surface,
                  borderWidth: 1,
                  borderColor: a.accent ? theme.colors.accentSoft : theme.colors.border,
                  borderRadius: theme.radii.lg,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  padding: 8,
                  ...theme.shadows.sm,
                }}
              >
                <View
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 13,
                    backgroundColor: medallionBg,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MaterialIcons name={a.icon} size={24} color={iconColor} />
                </View>
                <Text variant="caption" color="text" style={{ textAlign: 'center', fontWeight: '600' }} numberOfLines={1}>
                  {t(a.labelKey)}
                </Text>
              </PressableScale>
            </Animated.View>
          );
        })}
      </View>
    </Stack>
  );
}
