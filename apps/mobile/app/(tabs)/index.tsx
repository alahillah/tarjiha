import { useCallback, useEffect, useState } from 'react';
import { Image, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Link, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Animated, {
  interpolateColor,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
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

  // Scroll-linked translucent "glass" header: transparent at the top, fading to
  // a frosted bar with a hairline once content scrolls beneath it.
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const glassFrom = theme.name === 'dark' ? 'rgba(7,9,8,0)' : 'rgba(247,248,247,0)';
  const glassTo = theme.name === 'dark' ? 'rgba(7,9,8,0.86)' : 'rgba(247,248,247,0.88)';
  const headerBgStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(scrollY.value, [0, 36], [glassFrom, glassTo]),
  }));
  const hairlineStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, (scrollY.value - 8) / 28)),
  }));

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Animated.ScrollView
        style={{ flex: 1 }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        stickyHeaderIndices={[0]}
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={theme.colors.brand}
            colors={[theme.colors.brand]}
            progressViewOffset={insets.top + 56}
          />
        }
      >
        {/* Sticky brand header — pinned, gains a glass background on scroll. */}
        <Animated.View style={[{ paddingTop: insets.top + 6 }, headerBgStyle]}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingHorizontal: 16,
              paddingBottom: 10,
            }}
          >
            {/* The real app icon (ink square, cream ت, green dots) — never tint
                the brand mark, it flattens the two-tone identity. */}
            <Image
              source={require('@/assets/brand/tarjiha-app-icon-512.png')}
              style={{ width: 40, height: 40, borderRadius: 11 }}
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
          <Animated.View
            style={[
              {
                height: StyleSheet.hairlineWidth,
                backgroundColor: theme.colors.border,
              },
              hairlineStyle,
            ]}
          />
        </Animated.View>

        <Box paddingX="lg" paddingY="md" gap="lg">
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
      </Animated.ScrollView>
    </View>
  );
}
