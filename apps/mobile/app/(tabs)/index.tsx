import { useEffect, useState } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { supabase } from '@/lib/supabase';
import { isStaff } from '@/lib/staff';
import { listMyTeamInvites } from '@/lib/permissions';
import { HomePrayerTimes } from '@/components/home/HomePrayerTimes';

export default function HomeScreen() {
  const { t } = useTranslation('mosque');
  const { t: tStaff } = useTranslation('staff');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const [staff, setStaff] = useState(false);
  const [inviteCount, setInviteCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      try {
        const [ok, invites] = await Promise.all([
          isStaff(auth.user.id),
          listMyTeamInvites().catch(() => []),
        ]);
        if (!cancelled) {
          setStaff(ok);
          setInviteCount(invites.length);
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 24 }}
    >
      <Box paddingX="xl" paddingY="lg" gap="lg">
        <Stack gap="xs">
          <Text variant="displayMd">Tarjiha</Text>
          <Text variant="bodyMuted">{t('home.greeting')}</Text>
        </Stack>

        <HomePrayerTimes />

        <Link href="/add-mosque" asChild>
          <Button label={t('add.title')} size="lg" fullWidth />
        </Link>
        {inviteCount > 0 ? (
          <Link href="/invites" asChild>
            <Button
              label={`${t('team.myInvites')} (${inviteCount})`}
              variant="secondary"
              fullWidth
            />
          </Link>
        ) : null}
        {staff ? (
          <Link href="/staff" asChild>
            <Button label={tStaff('title')} variant="secondary" fullWidth />
          </Link>
        ) : null}
      </Box>
    </ScrollView>
  );
}
