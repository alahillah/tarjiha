import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { supabase } from '@/lib/supabase';
import { isStaff } from '@/lib/staff';

export default function HomeScreen() {
  const { t } = useTranslation('mosque');
  const { t: tStaff } = useTranslation('staff');
  const { theme } = useUnistyles();
  const [staff, setStaff] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      try {
        const ok = await isStaff(auth.user.id);
        if (!cancelled) setStaff(ok);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
        {staff ? (
          <Link href="/staff" asChild>
            <Button label={tStaff('title')} variant="secondary" fullWidth />
          </Link>
        ) : null}
      </Box>
    </ScrollView>
  );
}
