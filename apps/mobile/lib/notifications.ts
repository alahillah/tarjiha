import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import * as Localization from 'expo-localization';
import Constants from 'expo-constants';
import { Alert, Platform } from 'react-native';
import { supabase } from './supabase';
import type { Database } from '@tarjiha/supabase';

type Platform_ = Database['public']['Enums']['device_platform'];

// Module-level so the handler exists before any notification arrives; skipped
// on web where expo-notifications' native module is unavailable and throws.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'default',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#1F8B4C',
  });
  await Notifications.setNotificationChannelAsync('announcements', {
    name: 'Announcements & events',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 100, 200],
    lightColor: '#1F8B4C',
  });
}

async function getExpoPushToken(opts: { requestIfNeeded?: boolean } = {}): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (__DEV__) console.log('[notifications] skip: web');
    return null;
  }
  if (!Device.isDevice) {
    if (__DEV__) console.log('[notifications] skip: not a physical device (simulator)');
    return null;
  }

  const existing = await Notifications.getPermissionsAsync();
  let status = existing.status;
  if (__DEV__) console.log('[notifications] existing permission status:', status);
  if (status !== 'granted') {
    if (!opts.requestIfNeeded) {
      // Don't surface the OS prompt outside an explicit opt-in moment.
      if (__DEV__) console.log('[notifications] not granted and not requesting — bailing');
      return null;
    }
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
    if (__DEV__) console.log('[notifications] requested permission status:', status);
  }
  if (status !== 'granted') {
    if (__DEV__) console.log('[notifications] permission not granted — bailing');
    return null;
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    (Constants as { easConfig?: { projectId?: string } }).easConfig?.projectId;
  if (!projectId) {
    if (__DEV__) console.warn('[notifications] No EAS projectId; skipping push token.');
    return null;
  }
  if (__DEV__) console.log('[notifications] using projectId:', projectId);

  try {
    let token;
    let lastErr: unknown;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        token = await Notifications.getExpoPushTokenAsync({ projectId });
        break;
      } catch (e) {
        lastErr = e;
        if (__DEV__) console.warn(`[notifications] token attempt ${attempt} failed:`, e);
        if (attempt < 3) await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
    if (!token) throw lastErr;
    if (__DEV__) {
      console.log('[notifications] Expo push token:', token.data);
      Alert.alert('Expo Push Token (dev)', token.data);
    }
    return token.data;
  } catch (e) {
    if (__DEV__) {
      console.warn('[notifications] getExpoPushTokenAsync threw:', e);
      Alert.alert('Push token error', String(e));
    }
    return null;
  }
}

export async function registerDeviceForUser(
  userId: string,
  opts: { requestIfNeeded?: boolean } = {},
): Promise<void> {
  try {
    await ensureAndroidChannel();
    const token = await getExpoPushToken(opts);
    if (!token) return;

    const platform: Platform_ =
      Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';

    const { error } = await supabase.from('devices').upsert(
      {
        user_id: userId,
        expo_push_token: token,
        platform,
        locale: Localization.getLocales()[0]?.languageTag ?? null,
        timezone: Localization.getCalendars()[0]?.timeZone ?? null,
        app_version: Constants.expoConfig?.version ?? null,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: 'expo_push_token' }
    );
    if (error && __DEV__) console.warn('[notifications] upsert device failed:', error.message);
  } catch (err) {
    if (__DEV__) console.warn('[notifications] registerDeviceForUser error:', err);
  }
}
