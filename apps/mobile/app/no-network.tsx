import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { useNetworkStatus } from '@/hooks/use-network-status';

export default function NoNetworkScreen() {
  const router = useRouter();
  const { t } = useTranslation('common');
  const { refresh } = useNetworkStatus();
  const [checking, setChecking] = useState(false);

  const retry = async () => {
    setChecking(true);
    const online = await refresh();
    setChecking(false);
    if (online) router.replace('/');
  };

  return (
    <Box flex={1} paddingX="lg" paddingY="xl" bg="background">
      <Stack flex={1} justify="center" gap="lg">
        <Text variant="headingLg">{t('offline.title')}</Text>
        <Text variant="bodyMuted">{t('offline.message')}</Text>
        <Button label={t('actions.retry')} onPress={retry} loading={checking} />
      </Stack>
    </Box>
  );
}
