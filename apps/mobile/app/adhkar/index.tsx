import { ScrollView } from 'react-native';
import { Stack as NavStack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Box, Card, Stack, Text } from '@tarjiha/ui';

import { MenuRow, MenuSection } from '@/components/menu/MenuRow';
import adhkar from '@/data/adhkar.json';

type IconName = keyof typeof MaterialIcons.glyphMap;

type CategoryKey =
  | 'morning'
  | 'evening'
  | 'afterSalah'
  | 'sleep'
  | 'waking'
  | 'wudu'
  | 'mosque'
  | 'food'
  | 'bathroom'
  | 'travel'
  | 'distress'
  | 'forgiveness'
  | 'common';

const ORDER: CategoryKey[] = [
  'morning',
  'evening',
  'afterSalah',
  'sleep',
  'waking',
  'wudu',
  'mosque',
  'food',
  'bathroom',
  'travel',
  'distress',
  'forgiveness',
  'common',
];

const ICONS: Record<CategoryKey, IconName> = {
  morning: 'wb-sunny',
  evening: 'brightness-3',
  afterSalah: 'mosque',
  sleep: 'bedtime',
  waking: 'alarm',
  wudu: 'opacity',
  mosque: 'meeting-room',
  food: 'restaurant',
  bathroom: 'wash',
  travel: 'flight',
  distress: 'healing',
  forgiveness: 'spa',
  common: 'favorite-border',
};

export default function AdhkarIndexScreen() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const router = useRouter();

  const data = adhkar as Record<CategoryKey, unknown[]>;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('home.quickActions.adhkar'), headerShown: true }} />
      <Box paddingX="xl" paddingY="lg" gap="lg">
        <Text variant="bodyMuted">{t('adhkar.intro')}</Text>
        <Card>
          <MenuSection>
            {ORDER.map((key, idx) => {
              const count = data[key]?.length ?? 0;
              return (
                <MenuRow
                  key={key}
                  icon={ICONS[key]}
                  label={t(`adhkar.tabs.${key}`)}
                  hint={t('adhkar.entriesCount', { count })}
                  onPress={() => router.push(`/adhkar/${key}`)}
                  isFirst={idx === 0}
                  isLast={idx === ORDER.length - 1}
                />
              );
            })}
          </MenuSection>
        </Card>
        <Stack gap="xs">
          <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
            Hisnul Muslim — Fortress of the Muslim
          </Text>
        </Stack>
      </Box>
    </ScrollView>
  );
}
