import { useEffect } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import * as Localization from 'expo-localization';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';
import { useAddMosque } from '@/hooks/use-add-mosque';
import { CALC_METHODS, type AsrSchool, type CalcMethod } from '@/lib/onboarding-state';

export default function DetailsStep() {
  const { t } = useTranslation('mosque');
  const { t: tOnb } = useTranslation('onboarding');
  const { theme } = useUnistyles();
  const { draft, patch } = useAddMosque();

  // Auto-fill timezone on first visit.
  useEffect(() => {
    if (draft.timezone) return;
    const tz = Localization.getCalendars()[0]?.timeZone ?? 'UTC';
    patch({ timezone: tz });
  }, [draft.timezone, patch]);

  const handleNext = () => {
    if (!draft.nameEn.trim()) {
      Alert.alert(t('add.validation.nameRequired'));
      return;
    }
    if (!draft.timezone.trim()) {
      Alert.alert(t('add.validation.timezoneRequired'));
      return;
    }
    router.push('/add-mosque/photos');
  };

  const inputStyle = [
    styles.input,
    {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderRadius: theme.radii.md,
      color: theme.colors.text,
    },
  ];
  const placeholderColor = theme.colors.textMuted;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingBottom: 64 }}
      keyboardShouldPersistTaps="handled"
    >
      <Box paddingX="lg" paddingY="xl" gap="lg">
        <Stack gap="sm">
          <Text variant="label">{t('add.nameEn')}</Text>
          <TextInput
            value={draft.nameEn}
            onChangeText={(v) => patch({ nameEn: v })}
            placeholder={t('add.namePlaceholder')}
            placeholderTextColor={placeholderColor}
            style={inputStyle}
          />
        </Stack>
        <Stack gap="sm">
          <Text variant="label">{t('add.nameAr')}</Text>
          <TextInput
            value={draft.nameAr}
            onChangeText={(v) => patch({ nameAr: v })}
            placeholder={t('add.namePlaceholder')}
            placeholderTextColor={placeholderColor}
            style={inputStyle}
          />
        </Stack>
        <Stack gap="sm">
          <Text variant="label">{t('add.nameUr')}</Text>
          <TextInput
            value={draft.nameUr}
            onChangeText={(v) => patch({ nameUr: v })}
            placeholder={t('add.namePlaceholder')}
            placeholderTextColor={placeholderColor}
            style={inputStyle}
          />
        </Stack>

        <Stack gap="sm">
          <Text variant="label">{t('add.descriptionEn')}</Text>
          <TextInput
            value={draft.descriptionEn}
            onChangeText={(v) => patch({ descriptionEn: v })}
            placeholder={t('add.descriptionPlaceholder')}
            placeholderTextColor={placeholderColor}
            multiline
            style={[inputStyle, { minHeight: 88, textAlignVertical: 'top' }]}
          />
        </Stack>
        <Stack gap="sm">
          <Text variant="label">{t('add.descriptionAr')}</Text>
          <TextInput
            value={draft.descriptionAr}
            onChangeText={(v) => patch({ descriptionAr: v })}
            placeholder={t('add.descriptionPlaceholder')}
            placeholderTextColor={placeholderColor}
            multiline
            style={[inputStyle, { minHeight: 88, textAlignVertical: 'top' }]}
          />
        </Stack>
        <Stack gap="sm">
          <Text variant="label">{t('add.descriptionUr')}</Text>
          <TextInput
            value={draft.descriptionUr}
            onChangeText={(v) => patch({ descriptionUr: v })}
            placeholder={t('add.descriptionPlaceholder')}
            placeholderTextColor={placeholderColor}
            multiline
            style={[inputStyle, { minHeight: 88, textAlignVertical: 'top' }]}
          />
        </Stack>

        <Stack gap="sm">
          <Text variant="label">{t('add.address')}</Text>
          <TextInput
            value={draft.address}
            onChangeText={(v) => patch({ address: v })}
            placeholder={t('add.addressPlaceholder')}
            placeholderTextColor={placeholderColor}
            style={inputStyle}
          />
        </Stack>
        <Stack direction="row" gap="md">
          <Stack gap="sm" style={{ flex: 1 }}>
            <Text variant="label">{t('add.city')}</Text>
            <TextInput
              value={draft.city}
              onChangeText={(v) => patch({ city: v })}
              placeholderTextColor={placeholderColor}
              style={inputStyle}
            />
          </Stack>
          <Stack gap="sm" style={{ flex: 1 }}>
            <Text variant="label">{t('add.countryCode')}</Text>
            <TextInput
              value={draft.countryCode}
              onChangeText={(v) => patch({ countryCode: v.toUpperCase().slice(0, 2) })}
              autoCapitalize="characters"
              maxLength={2}
              placeholderTextColor={placeholderColor}
              style={inputStyle}
            />
          </Stack>
        </Stack>

        <Stack gap="sm">
          <Text variant="label">{t('add.timezone')}</Text>
          <TextInput
            value={draft.timezone}
            onChangeText={(v) => patch({ timezone: v })}
            placeholderTextColor={placeholderColor}
            style={inputStyle}
          />
        </Stack>

        <Stack gap="sm">
          <Text variant="label">{t('add.asrSchool')}</Text>
          <Stack direction="row" gap="sm">
            {(['standard', 'hanafi'] as AsrSchool[]).map((school) => {
              const selected = school === draft.asrSchool;
              return (
                <Pressable
                  key={school}
                  onPress={() => patch({ asrSchool: school })}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[
                    styles.chip,
                    {
                      flex: 1,
                      backgroundColor: selected ? theme.colors.brandSoft : theme.colors.surface,
                      borderColor: selected ? theme.colors.brand : theme.colors.border,
                      borderRadius: theme.radii.md,
                    },
                  ]}
                >
                  <Text variant="body" align="center">
                    {school === 'standard' ? tOnb('prayer.asrStandard') : tOnb('prayer.asrHanafi')}
                  </Text>
                </Pressable>
              );
            })}
          </Stack>
        </Stack>

        <Stack gap="sm">
          <Text variant="label">{t('add.calcMethod')}</Text>
          <Stack gap="sm">
            {CALC_METHODS.map((m: CalcMethod) => {
              const selected = m === draft.calcMethod;
              return (
                <Pressable
                  key={m}
                  onPress={() => patch({ calcMethod: m })}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? theme.colors.brandSoft : theme.colors.surface,
                      borderColor: selected ? theme.colors.brand : theme.colors.border,
                      borderRadius: theme.radii.md,
                    },
                  ]}
                >
                  <Text variant="body">{tOnb(`calcMethods.${m}`)}</Text>
                </Pressable>
              );
            })}
          </Stack>
        </Stack>

        <Stack gap="sm">
          <Text variant="label">{t('add.contactEmail')}</Text>
          <TextInput
            value={draft.contactEmail}
            onChangeText={(v) => patch({ contactEmail: v })}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholderTextColor={placeholderColor}
            style={inputStyle}
          />
        </Stack>
        <Stack gap="sm">
          <Text variant="label">{t('add.contactPhone')}</Text>
          <TextInput
            value={draft.contactPhone}
            onChangeText={(v) => patch({ contactPhone: v })}
            keyboardType="phone-pad"
            placeholderTextColor={placeholderColor}
            style={inputStyle}
          />
        </Stack>
        <Stack gap="sm">
          <Text variant="label">{t('add.websiteUrl')}</Text>
          <TextInput
            value={draft.websiteUrl}
            onChangeText={(v) => patch({ websiteUrl: v })}
            keyboardType="url"
            autoCapitalize="none"
            placeholderTextColor={placeholderColor}
            style={inputStyle}
          />
        </Stack>

        <Button
          label={t('add.next')}
          onPress={handleNext}
          fullWidth
          size="lg"
        />
      </Box>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    fontSize: 16,
    minHeight: 52,
  },
  chip: {
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
});
