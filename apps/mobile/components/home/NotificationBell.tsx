import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Text } from '@tarjiha/ui';

import { useUnreadThreadCount } from '@/hooks/use-inbox';
import { useRequireAuth } from '@/hooks/use-require-auth';

/**
 * Home-header bell → the notification inbox. The badge counts questions with
 * unread activity (WhatsApp-style: threads, not individual events) and stays
 * live via the realtime subscription inside useUnreadThreadCount.
 */
export function NotificationBell() {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const router = useRouter();
  const { requireAuth } = useRequireAuth();
  const { count } = useUnreadThreadCount();

  return (
    <Pressable
      onPress={() => requireAuth('inbox', () => router.push('/inbox'))}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={t('inbox.title')}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <View>
        <MaterialIcons name="notifications-none" size={26} color={theme.colors.text} />
        {count > 0 ? (
          <View
            style={{
              // Logical `end` keeps the badge on the bell's outer corner in RTL.
              position: 'absolute',
              top: -4,
              end: -6,
              minWidth: 16,
              height: 16,
              borderRadius: 8,
              paddingHorizontal: 3,
              backgroundColor: theme.colors.danger,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700', lineHeight: 12 }}>
              {count > 9 ? '9+' : String(count)}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
