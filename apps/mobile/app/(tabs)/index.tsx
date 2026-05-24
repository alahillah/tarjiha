import { useEffect, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Text } from '@tarjiha/ui';

import { supabase } from '@/lib/supabase';
import { listMyTeamInvites } from '@/lib/permissions';
import { HomePrayerTimes } from '@/components/home/HomePrayerTimes';
import { HomeFeed } from '@/components/home/HomeFeed';
import { QuickActions } from '@/components/home/QuickActions';

export default function HomeScreen() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const [inviteCount, setInviteCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      try {
        const invites = await listMyTeamInvites().catch(() => []);
        if (!cancelled) setInviteCount(invites.length);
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
      <Box paddingX="xl" paddingY="md" gap="md">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              backgroundColor: theme.colors.brandSoft,
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            <Image
              source={require('@/assets/brand/tarjiha-mark-192.png')}
              style={{ width: 36, height: 36, tintColor: theme.colors.brand }}
              resizeMode="contain"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="headingLg">Tarjiha</Text>
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {t('home.greeting')}
            </Text>
          </View>
        </View>

        <HomePrayerTimes />

        <QuickActions />

        <HomeFeed />

        {inviteCount > 0 ? (
          <Link href="/invites" asChild>
            <Button
              label={`${t('team.myInvites')} (${inviteCount})`}
              variant="secondary"
              fullWidth
            />
          </Link>
        ) : null}
      </Box>
    </ScrollView>
  );
}
