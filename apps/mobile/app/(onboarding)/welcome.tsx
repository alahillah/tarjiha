import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';
import { SUPPORTED_LOCALES, type Locale } from '@tarjiha/i18n';

import { useProfile } from '@/hooks/use-profile';

export default function WelcomeStep() {
  const { t, i18n } = useTranslation('onboarding');
  const { t: tCommon } = useTranslation('common');
  const { theme } = useUnistyles();
  const { profile, updateProfile } = useProfile();

  const [displayName, setDisplayName] = useState<string>(profile?.display_name ?? '');
  const [locale, setLocale] = useState<Locale>((profile?.locale as Locale) ?? (i18n.language as Locale) ?? 'en');
  const [isSaving, setIsSaving] = useState(false);

  const handleLocaleChange = useCallback(
    async (next: Locale) => {
      setLocale(next);
      await i18n.changeLanguage(next);
    },
    [i18n],
  );

  const handleNext = useCallback(async () => {
    setIsSaving(true);
    try {
      await updateProfile({
        display_name: displayName.trim() || null,
        locale,
      });
      router.push('/(onboarding)/prayer');
    } finally {
      setIsSaving(false);
    }
  }, [displayName, locale, updateProfile]);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={{ flex: 1, paddingTop: 64 }}>
        <Box paddingX="lg" paddingY="xl" gap="xl" flex={1}>
          <Stack gap="sm">
            <Text variant="caption" color="textMuted">
              {t('step', { current: 1, total: 3 })}
            </Text>
            <Text variant="displayMd">{t('welcome.title')}</Text>
            <Text variant="bodyMuted">{t('welcome.subtitle')}</Text>
          </Stack>

          <Stack gap="md">
            <Text variant="label">{t('welcome.displayNameLabel')}</Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder={t('welcome.displayNamePlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              autoCapitalize="words"
              autoComplete="name"
              editable={!isSaving}
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  color: theme.colors.text,
                  fontSize: theme.fontSizes.md,
                  borderRadius: theme.radii.md,
                },
              ]}
            />
          </Stack>

          <Stack gap="md">
            <Text variant="label">{t('welcome.localeLabel')}</Text>
            <Stack gap="sm">
              {SUPPORTED_LOCALES.map((l) => (
                <Pressable
                  key={l}
                  onPress={() => handleLocaleChange(l)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: l === locale }}
                  style={[
                    styles.option,
                    {
                      backgroundColor:
                        l === locale ? theme.colors.brandSoft : theme.colors.surface,
                      borderColor: l === locale ? theme.colors.brand : theme.colors.border,
                      borderRadius: theme.radii.md,
                    },
                  ]}
                >
                  <Text variant="body">{tCommon(`language.${l}`)}</Text>
                </Pressable>
              ))}
            </Stack>
          </Stack>

          <View style={{ flex: 1 }} />

          <Button
            label={t('next')}
            onPress={handleNext}
            loading={isSaving}
            fullWidth
            size="lg"
          />
        </Box>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    minHeight: 52,
    textAlign: 'left',
  },
  option: {
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
});
