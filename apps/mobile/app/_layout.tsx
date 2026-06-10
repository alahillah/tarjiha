import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Notifications from 'expo-notifications';
import { setAudioModeAsync } from 'expo-audio';
import 'react-native-reanimated';

import { PLAYBACK_AUDIO_MODE } from '@/lib/audio';

// Imports are hoisted, so PLAYBACK_AUDIO_MODE is initialized before this runs.
void setAudioModeAsync(PLAYBACK_AUDIO_MODE).catch((err) => {
  if (__DEV__) console.warn('[audio] setAudioModeAsync failed', err);
});

// Side-effect import: registers Tarjiha themes/breakpoints with Unistyles.
// MUST run before any component that calls StyleSheet.create from @tarjiha/ui.
import { themes as tarjihaThemes } from '@tarjiha/ui';

import { I18nProvider } from '@/i18n/I18nProvider';
import { ProfileLocaleSync } from '@/i18n/ProfileLocaleSync';
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { ProfileProvider, useProfile } from '@/hooks/use-profile';
import { ThemePreferenceProvider, useThemePreference } from '@/hooks/use-theme-preference';
import { registerDeviceForUser } from '@/lib/notifications';
import { syncPrayerNotifications } from '@/lib/schedule-sync';
import { clearGeofencing, ensureBackgroundLocationPermission } from '@/lib/geofencing';

export const unstable_settings = {
  anchor: '(tabs)',
};

const NETWORK_REQUIRED_ROOTS = new Set([
  'add-mosque',
  'mosque',
  'my-mosques',
  'notifications',
  'invites',
  'profile',
  'staff',
  'feed',
  'sheikh',
]);

function routeRequiresNetwork(segments: string[]) {
  const group = segments[0];
  if (!group) return false;
  if (group === '(auth)' || group === '(onboarding)') return true;
  if (group === '(tabs)') {
    const tab = segments[1];
    // Only the Discover (explore) tab strictly requires a live network connection.
    return tab === 'explore';
  }
  return NETWORK_REQUIRED_ROOTS.has(group);
}

function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, isLoading: authLoading } = useAuth();
  const { profile, isLoading: profileLoading, isHydrated: profileHydrated } = useProfile();
  const { isOnline, isResolved } = useNetworkStatus();
  const segments = useSegments();
  const router = useRouter();

  const group = segments[0];
  const inAuthGroup = group === '(auth)';
  const inOnboardingGroup = group === '(onboarding)';
  const inNoNetworkScreen = group === 'no-network';

  useEffect(() => {
    if (!isResolved) return;
    const needsNetwork = routeRequiresNetwork(segments);
    if (!isOnline && needsNetwork && !inNoNetworkScreen) {
      router.replace('/no-network');
      return;
    }
    if (isOnline && inNoNetworkScreen) {
      router.replace('/');
    }
  }, [inNoNetworkScreen, isOnline, isResolved, router, segments]);

  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid) return;
    void registerDeviceForUser(uid);
    void (async () => {
      // Escalate to background ("Always") location so the proximity gate keeps
      // working with the app closed, then sync (which registers geofences) once
      // we know whether it was granted.
      await ensureBackgroundLocationPermission().catch(() => false);
      const r = await syncPrayerNotifications(uid);
      if (__DEV__) console.log('[schedule-sync] startup', r);
    })();
  }, [session?.user?.id]);

  // Stop background monitoring and forget the user on sign-out.
  useEffect(() => {
    if (!authLoading && !session) void clearGeofencing();
  }, [authLoading, session]);

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void syncPrayerNotifications(userId).then((r) => {
          if (__DEV__) console.log('[schedule-sync] foreground', r);
        });
      }
    });
    return () => sub.remove();
  }, [session?.user?.id]);

  // Navigate to the right screen when user taps a push notification
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as Record<string, unknown>;
      const kind = data?.kind as string | undefined;
      const mosqueId = data?.mosqueId as string | undefined;
      const postId = data?.postId as string | undefined;
      const anchor = data?.anchor as string | undefined;
      if ((kind === 'feed_comment' || kind === 'feed_reply') && postId) {
        router.push({
          pathname: '/feed/[postId]',
          params: anchor ? { postId, anchor } : { postId },
        });
        return;
      }
      if (kind === 'feed_answer' && postId) {
        router.push(`/feed/${postId}`);
        return;
      }
      if (kind === 'feed_question') {
        router.push('/feed/sheikh-queue');
        return;
      }
      if (!mosqueId) return;
      if (kind === 'announcement') {
        router.push(`/mosque/${mosqueId}/announcements`);
      } else if (kind === 'event') {
        router.push(`/mosque/${mosqueId}/events`);
      } else if (kind === 'iqamah_change') {
        router.push(`/mosque/${mosqueId}`);
      }
    });
    return () => sub.remove();
  }, [router]);

  useEffect(() => {
    if (authLoading) return;

    if (!session) {
      if (!inAuthGroup && !inNoNetworkScreen) router.replace('/(auth)/sign-in');
      return;
    }

    // Authenticated: wait for the profile fetch before deciding onboarding.
    if (profileLoading) return;
    // Don't push the user to /(onboarding) just because we couldn't read the
    // profile (e.g. device is offline and we have nothing cached). Only act
    // once we have a definitive answer.
    if (!profileHydrated) return;

    const needsOnboarding = !profile?.onboarded_at;
    if (needsOnboarding) {
      if (!inOnboardingGroup && !inNoNetworkScreen) router.replace('/(onboarding)/welcome');
      return;
    }

    if (inAuthGroup || inOnboardingGroup || inNoNetworkScreen) {
      router.replace('/');
    }
  }, [
    authLoading,
    inAuthGroup,
    inNoNetworkScreen,
    inOnboardingGroup,
    profile,
    profileHydrated,
    profileLoading,
    router,
    session,
  ]);

  if (authLoading) return <View style={{ flex: 1 }} />;
  // Wait for profile too (when signed in) so we don't briefly render
  // (tabs)/(onboarding) before the AuthGate decides where to send the user.
  if (session && profileLoading && !profileHydrated) return <View style={{ flex: 1 }} />;
  return <>{children}</>;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    UthmanicHafs: require('../assets/fonts/UthmanicHafs1Ver18.ttf'),
  });

  if (!fontsLoaded) return null;

  return (
    <I18nProvider>
      <AuthProvider>
        <ProfileProvider>
          <ThemePreferenceProvider>
            <ThemedRoot />
          </ThemePreferenceProvider>
        </ProfileProvider>
      </AuthProvider>
    </I18nProvider>
  );
}

/**
 * React Navigation theme derived from the Tarjiha palette so native chrome
 * (stack headers, back buttons, tab bar background) matches the app instead
 * of the stock iOS blue / plain white defaults.
 */
function buildNavTheme(scheme: 'light' | 'dark') {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const c = tarjihaThemes[scheme].colors;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: c.brand,
      background: c.background,
      card: c.surface,
      text: c.text,
      border: c.border,
      notification: c.danger,
    },
  };
}

const navThemes = {
  light: buildNavTheme('light'),
  dark: buildNavTheme('dark'),
} as const;

function ThemedRoot() {
  const { effective } = useThemePreference();
  const { t } = useTranslation('feed');
  const { t: tMosque } = useTranslation('mosque');
  const { t: tMore } = useTranslation('more');
  return (
    <ThemeProvider value={navThemes[effective]}>
      <ProfileLocaleSync />
      <AuthGate>
        <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerBackTitle: '' }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
          <Stack.Screen name="add-mosque" options={{ headerShown: true, presentation: 'modal' }} />
          <Stack.Screen name="profile" options={{ headerShown: true }} />
          <Stack.Screen name="my-mosques" options={{ headerShown: true }} />
          <Stack.Screen name="notifications" options={{ headerShown: true }} />
          <Stack.Screen name="language" options={{ headerShown: true }} />
          <Stack.Screen name="appearance" options={{ headerShown: true }} />
          <Stack.Screen name="qibla" options={{ headerShown: false }} />
          <Stack.Screen name="quran" options={{ headerShown: true }} />
          <Stack.Screen name="adhkar/index" options={{ headerShown: true }} />
          <Stack.Screen name="adhkar/[category]" options={{ headerShown: true }} />
          <Stack.Screen name="no-network" options={{ headerShown: false }} />
          <Stack.Screen name="mosque/[id]" options={{ headerShown: true }} />
          <Stack.Screen name="mosque/[id]/iqamah" options={{ headerShown: true, title: tMosque('iqamah.manage.title') }} />
          <Stack.Screen name="mosque/[id]/overrides" options={{ headerShown: true, title: tMosque('overrides.manage.title') }} />
          <Stack.Screen name="mosque/flag" options={{ headerShown: true, presentation: 'modal', title: tMosque('flag.title') }} />
          <Stack.Screen name="feed/ask" options={{ headerShown: true, presentation: 'modal', title: t('askQuestion') }} />
          <Stack.Screen name="feed/[postId]" options={{ headerShown: true, title: t('detail.question') }} />
          <Stack.Screen name="feed/my-posts" options={{ headerShown: true, title: t('myQuestions') }} />
          <Stack.Screen name="feed/sheikh-queue" options={{ headerShown: true, title: t('sheikh.queue') }} />
          <Stack.Screen name="sheikh/apply" options={{ headerShown: true, presentation: 'modal', title: tMore('rows.applySheikh') }} />
        </Stack>
      </AuthGate>
      <StatusBar style={effective === 'dark' ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}
