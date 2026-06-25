import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Text } from '@tarjiha/ui';

import { PressableScale } from '@/components/ui/PressableScale';
import { useUnreadThreadCount } from '@/hooks/use-inbox';
import { useRequireAuth } from '@/hooks/use-require-auth';

/**
 * Home-header bell → the notification inbox. The badge counts questions with
 * unread activity (WhatsApp-style: threads, not individual events) and stays
 * live via the realtime subscription inside useUnreadThreadCount. The badge
 * springs whenever the count changes so new activity catches the eye.
 */
export function NotificationBell() {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const router = useRouter();
  const reduced = useReducedMotion();
  const { requireAuth } = useRequireAuth();
  const { count } = useUnreadThreadCount();

  const scale = useSharedValue(1);
  const prevCount = useRef(count);
  useEffect(() => {
    if (count !== prevCount.current) {
      const increased = count > prevCount.current;
      prevCount.current = count;
      if (!reduced && count > 0 && increased) {
        scale.value = withSequence(
          withSpring(1.32, theme.motion.spring.snappy),
          withSpring(1, theme.motion.spring.gentle),
        );
      }
    }
  }, [count, reduced, scale, theme.motion.spring.snappy, theme.motion.spring.gentle]);

  const badgeStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <PressableScale
      haptic="selection"
      onPress={() => requireAuth('inbox', () => router.push('/inbox'))}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={t('inbox.title')}
    >
      <View>
        <MaterialIcons name="notifications-none" size={26} color={theme.colors.text} />
        {count > 0 ? (
          <Animated.View
            style={[
              {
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
              },
              badgeStyle,
            ]}
          >
            <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700', lineHeight: 12 }}>
              {count > 9 ? '9+' : String(count)}
            </Text>
          </Animated.View>
        ) : null}
      </View>
    </PressableScale>
  );
}
