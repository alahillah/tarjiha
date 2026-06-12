import { useState } from 'react';
import { Alert, I18nManager, Platform, Pressable, ScrollView, View } from 'react-native';
import * as Updates from 'expo-updates';
import { Stack as NavStack, useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Card, Stack, Text } from '@tarjiha/ui';
import { isRTL } from '@tarjiha/i18n';

import { useProfile } from '@/hooks/use-profile';

type Locale = 'en' | 'ar' | 'ur';

const LANGS: { code: Locale; label: string; native: string }[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'ar', label: 'Arabic', native: 'العربية' },
  { code: 'ur', label: 'Urdu', native: 'اردو' },
];

export default function LanguageScreen() {
  const { t, i18n } = useTranslation('more');
  const { theme } = useUnistyles();
  const router = useRouter();
  const { profile, updateProfile } = useProfile();

  const current = (profile?.locale as Locale | undefined) ?? (i18n.language as Locale) ?? 'en';
  const [busy, setBusy] = useState(false);

  const choose = async (code: Locale) => {
    if (code === current || busy) return;
    setBusy(true);
    try {
      const directionChanges = Platform.OS !== 'web' && isRTL(code) !== I18nManager.isRTL;

      await i18n.changeLanguage(code);
      await updateProfile({ locale: code });

      if (directionChanges) {
        // RTL flip only takes effect after a JS reload on native.
        Alert.alert(
          t('language.restartTitle'),
          t('language.restartMessage'),
          [
            {
              text: t('language.restartNow'),
              onPress: () => {
                Updates.reloadAsync().catch(() => {
                  // Dev client / non-updates build: surface a hint instead.
                  Alert.alert(t('language.restartTitle'), t('language.restartManual'));
                });
              },
            },
            { text: t('language.restartLater'), style: 'cancel', onPress: () => router.back() },
          ],
          { cancelable: false },
        );
        return;
      }

      router.back();
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('rows.language'), headerShown: true }} />
      <Box paddingX="lg" paddingY="lg" gap="lg">
        <Text variant="bodyMuted">{t('language.intro')}</Text>
        <Card>
          <Stack gap="none">
            {LANGS.map((l, idx) => {
              const selected = l.code === current;
              return (
                <Pressable
                  key={l.code}
                  onPress={() => choose(l.code)}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingVertical: 14,
                    paddingHorizontal: 4,
                    borderBottomWidth: idx < LANGS.length - 1 ? 1 : 0,
                    borderBottomColor: theme.colors.border,
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <View style={{ flex: 1 }}>
                    <Text variant="body" style={{ fontWeight: '500' }}>
                      {l.native}
                    </Text>
                    <Text variant="caption" color="textMuted">
                      {l.label}
                    </Text>
                  </View>
                  {selected ? (
                    <MaterialIcons name="check" size={20} color={theme.colors.brand} />
                  ) : null}
                </Pressable>
              );
            })}
          </Stack>
        </Card>
      </Box>
    </ScrollView>
  );
}
