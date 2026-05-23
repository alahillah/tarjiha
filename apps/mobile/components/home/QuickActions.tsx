import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Stack, Text } from '@tarjiha/ui';

type IconName = keyof typeof MaterialIcons.glyphMap;

interface Action {
  key: 'quran' | 'adhkar' | 'qibla';
  icon: IconName;
  href: '/quran' | '/adhkar' | '/qibla';
}

const ACTIONS: Action[] = [
  { key: 'quran', icon: 'menu-book', href: '/quran' },
  { key: 'adhkar', icon: 'auto-stories', href: '/adhkar' },
  { key: 'qibla', icon: 'explore', href: '/qibla' },
];

export function QuickActions() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const router = useRouter();

  return (
    <Stack gap="sm">
      <Text variant="headingSm">{t('home.quickActions.title')}</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {ACTIONS.map((a) => (
          <Pressable
            key={a.key}
            onPress={() => router.push(a.href)}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flex: 1,
              aspectRatio: 1,
              backgroundColor: theme.colors.surface,
              borderWidth: 1,
              borderColor: theme.colors.border,
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              opacity: pressed ? 0.7 : 1,
              padding: 8,
            })}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                backgroundColor: theme.colors.brandSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <MaterialIcons name={a.icon} size={24} color={theme.colors.brand} />
            </View>
            <Text variant="caption" style={{ textAlign: 'center', fontWeight: '500' }}>
              {t(`home.quickActions.${a.key}`)}
            </Text>
          </Pressable>
        ))}
      </View>
    </Stack>
  );
}
