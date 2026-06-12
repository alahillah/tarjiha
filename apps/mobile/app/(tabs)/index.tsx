import { useCallback, useEffect, useState } from 'react';
import { Image, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Link, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Text } from '@tarjiha/ui';

import { supabase } from '@/lib/supabase';
import { listMyTeamInvites } from '@/lib/permissions';
import { useMyMosques } from '@/hooks/use-my-mosques';
import { HomePrayerTimes } from '@/components/home/HomePrayerTimes';
import { HomeFeed } from '@/components/home/HomeFeed';
import { QuickActions } from '@/components/home/QuickActions';
import { NotificationBell } from '@/components/home/NotificationBell';

export default function HomeScreen() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  // Single source of truth for joined mosques — shared by the prayer card and
  // the feed below so Home doesn't fetch/subscribe twice.
  const { mosques, primary, isLoading: mosquesLoading, selectPrimary, refresh } = useMyMosques();
  const [inviteCount, setInviteCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);

  // Flips true after the first mosque fetch resolves and stays true, so
  // focus-triggered refetches don't flash loading states over real content.
  const [mosquesReady, setMosquesReady] = useState(false);
  useEffect(() => {
    if (!mosquesLoading) setMosquesReady(true);
  }, [mosquesLoading]);

  const loadInvites = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const invites = await listMyTeamInvites().catch(() => []);
    setInviteCount(invites.length);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadInvites();
    }, [loadInvites]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refresh(), loadInvites()]);
      setRefreshToken((n) => n + 1);
    } finally {
      setRefreshing(false);
    }
  }, [refresh, loadInvites]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 24 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void onRefresh()}
          tintColor={theme.colors.brand}
          colors={[theme.colors.brand]}
          progressViewOffset={insets.top}
        />
      }
    >
      {/* Top inset already comes from the ScrollView's contentContainerStyle —
          no extra top padding here so the header lines up with the Q&A feed. */}
      <Box paddingX="lg" paddingY="md" gap="md" style={{ paddingTop: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {/* The real app icon (ink square, cream ت, green dots) — never tint
              the brand mark, it flattens the two-tone identity. */}
          <Image
            source={require('@/assets/brand/tarjiha-app-icon-512.png')}
            style={{ width: 44, height: 44, borderRadius: 12 }}
            resizeMode="cover"
          />
          <View style={{ flex: 1 }}>
            <Text variant="headingLg">Tarjiha</Text>
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {t('home.greeting')}
            </Text>
          </View>
          {/* Last child of the flex row → top-right in LTR, top-left in RTL. */}
          <NotificationBell />
        </View>

        <HomePrayerTimes
          mosques={mosques}
          primary={primary}
          mosquesReady={mosquesReady}
          selectPrimary={selectPrimary}
          refreshToken={refreshToken}
        />

        <QuickActions />

        <HomeFeed mosques={mosques} mosquesReady={mosquesReady} />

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
