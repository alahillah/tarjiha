import { Pressable, ScrollView } from 'react-native';
import { Stack as NavStack } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Card, Stack, Text } from '@tarjiha/ui';

import { useThemePreference, type ThemePreference } from '@/hooks/use-theme-preference';

interface Option {
  code: ThemePreference;
  icon: keyof typeof MaterialIcons.glyphMap;
  labelKey: 'system' | 'light' | 'dark';
  hintKey?: 'systemHint';
}

const OPTIONS: Option[] = [
  { code: 'system', icon: 'phone-iphone', labelKey: 'system', hintKey: 'systemHint' },
  { code: 'light', icon: 'light-mode', labelKey: 'light' },
  { code: 'dark', icon: 'dark-mode', labelKey: 'dark' },
];

export default function AppearanceScreen() {
  const { t } = useTranslation('more');
  const { theme } = useUnistyles();
  const { preference, setPreference } = useThemePreference();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('rows.appearance'), headerShown: true }} />
      <Box paddingX="xl" paddingY="lg" gap="lg">
        <Text variant="bodyMuted">{t('appearance.intro')}</Text>
        <Card>
          <Stack gap="none">
            {OPTIONS.map((opt, idx) => {
              const selected = opt.code === preference;
              return (
                <Pressable
                  key={opt.code}
                  onPress={() => void setPreference(opt.code)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingVertical: 14,
                    paddingHorizontal: 4,
                    borderBottomWidth: idx < OPTIONS.length - 1 ? 1 : 0,
                    borderBottomColor: theme.colors.border,
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <MaterialIcons
                    name={opt.icon}
                    size={22}
                    color={selected ? theme.colors.brand : theme.colors.textMuted}
                    style={{ marginRight: 12 }}
                  />
                  <Stack gap="none" style={{ flex: 1 }}>
                    <Text variant="body" style={{ fontWeight: '500' }}>
                      {t(`appearance.${opt.labelKey}`)}
                    </Text>
                    {opt.hintKey ? (
                      <Text variant="caption" color="textMuted">
                        {t(`appearance.${opt.hintKey}`)}
                      </Text>
                    ) : null}
                  </Stack>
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
