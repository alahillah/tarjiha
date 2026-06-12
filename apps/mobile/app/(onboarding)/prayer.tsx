import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as Localization from 'expo-localization';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { useProfile } from '@/hooks/use-profile';

import { CALC_METHODS, type AsrSchool, type CalcMethod } from '@/lib/onboarding-state';

const detectTimezone = (): string => {
  const tz = Localization.getCalendars()[0]?.timeZone;
  return tz ?? 'UTC';
};

export default function PrayerStep() {
  const { t } = useTranslation('onboarding');
  const { theme } = useUnistyles();
  const { profile, updateProfile } = useProfile();

  const detectedTz = useMemo(detectTimezone, []);
  const [timezone, setTimezone] = useState<string>(profile?.timezone ?? detectedTz);
  const [calcMethod, setCalcMethod] = useState<CalcMethod>(
    (profile?.calc_method as CalcMethod) ?? 'muslim_world_league',
  );
  const [asrSchool, setAsrSchool] = useState<AsrSchool>(
    (profile?.asr_school as AsrSchool) ?? 'standard',
  );
  const [isSaving, setIsSaving] = useState(false);

  const handleNext = useCallback(async () => {
    setIsSaving(true);
    try {
      await updateProfile({ timezone, calc_method: calcMethod, asr_school: asrSchool });
      router.push('/(onboarding)/notifs');
    } finally {
      setIsSaving(false);
    }
  }, [timezone, calcMethod, asrSchool, updateProfile]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: 64 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <Box paddingX="lg" paddingY="xl" gap="xl">
          <Stack gap="sm">
            <Text variant="caption" color="textMuted">
              {t('step', { current: 2, total: 3 })}
            </Text>
            <Text variant="displayMd">{t('prayer.title')}</Text>
            <Text variant="bodyMuted">{t('prayer.subtitle')}</Text>
          </Stack>

          <Stack gap="sm">
            <Text variant="label">{t('prayer.timezoneLabel')}</Text>
            <View
              style={[
                styles.staticField,
                {
                  backgroundColor: theme.colors.surfaceMuted,
                  borderColor: theme.colors.border,
                  borderRadius: theme.radii.md,
                },
              ]}
            >
              <Text variant="body">{timezone}</Text>
            </View>
            <Text variant="caption" color="textMuted">
              {t('prayer.timezoneDetected', { tz: detectedTz })}
            </Text>
          </Stack>

          <Stack gap="sm">
            <Text variant="label">{t('prayer.asrSchoolLabel')}</Text>
            <Stack direction="row" gap="sm">
              {(['standard', 'hanafi'] as const).map((school) => (
                <Pressable
                  key={school}
                  onPress={() => setAsrSchool(school)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: school === asrSchool }}
                  style={[
                    styles.chip,
                    {
                      flex: 1,
                      backgroundColor:
                        school === asrSchool ? theme.colors.brandSoft : theme.colors.surface,
                      borderColor:
                        school === asrSchool ? theme.colors.brand : theme.colors.border,
                      borderRadius: theme.radii.md,
                    },
                  ]}
                >
                  <Text variant="body" align="center">
                    {school === 'standard' ? t('prayer.asrStandard') : t('prayer.asrHanafi')}
                  </Text>
                </Pressable>
              ))}
            </Stack>
          </Stack>

          <Stack gap="sm">
            <Text variant="label">{t('prayer.calcMethodLabel')}</Text>
            <Stack gap="sm">
              {CALC_METHODS.map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setCalcMethod(m)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: m === calcMethod }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        m === calcMethod ? theme.colors.brandSoft : theme.colors.surface,
                      borderColor: m === calcMethod ? theme.colors.brand : theme.colors.border,
                      borderRadius: theme.radii.md,
                    },
                  ]}
                >
                  <Text variant="body">{t(`calcMethods.${m}`)}</Text>
                </Pressable>
              ))}
            </Stack>
          </Stack>

          <Button label={t('next')} onPress={handleNext} loading={isSaving} fullWidth size="lg" />
        </Box>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  staticField: {
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    minHeight: 52,
    justifyContent: 'center',
  },
  chip: {
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
});
