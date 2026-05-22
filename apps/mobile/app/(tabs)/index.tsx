import { ScrollView, View } from 'react-native';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

export default function HomeScreen() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={{ height: 64 }} />
      <Box padding="xl" gap="lg">
        <Stack gap="sm">
          <Text variant="displayMd">Tarjiha</Text>
          <Text variant="bodyMuted">{t('add.locationHelp')}</Text>
        </Stack>
        <Link href="/add-mosque" asChild>
          <Button label={t('add.title')} size="lg" fullWidth />
        </Link>
      </Box>
    </ScrollView>
  );
}
