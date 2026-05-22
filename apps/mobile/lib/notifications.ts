import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import * as Localization from 'expo-localization';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from './supabase';
import type { Database } from '@tarjiha/supabase';

type Platform_ = Database['public']['Enums']['device_platform'];

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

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

async function getExpoPushToken(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  if (!Device.isDevice) return null;

  const existing = await Notifications.getPermissionsAsync();
  let status = existing.status;
  if (status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }
  if (status !== 'granted') return null;

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    (Constants as { easConfig?: { projectId?: string } }).easConfig?.projectId;
  if (!projectId) {
    if (__DEV__) console.warn('[notifications] No EAS projectId; skipping push token.');
    return null;
  }

  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  return token.data;
}

export async function registerDeviceForUser(userId: string): Promise<void> {
  try {
    await ensureAndroidChannel();
    const token = await getExpoPushToken();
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
