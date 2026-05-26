import { useState } from 'react';
import { useRouter } from 'expo-router';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { useNetworkStatus } from '@/hooks/use-network-status';

export default function NoNetworkScreen() {
  const router = useRouter();
  const { refresh } = useNetworkStatus();
  const [checking, setChecking] = useState(false);

  const retry = async () => {
    setChecking(true);
    const online = await refresh();
    setChecking(false);
    if (online) router.replace('/');
  };

  return (
    <Box flex={1} padding="xl" bg="background">
      <Stack flex={1} justify="center" gap="lg">
        <Text variant="headingLg">No internet connection</Text>
        <Text variant="bodyMuted">
          This screen needs internet. Please connect to Wi-Fi or mobile data and try again.
        </Text>
        <Button label="Retry" onPress={retry} loading={checking} />
      </Stack>
    </Box>
  );
}
