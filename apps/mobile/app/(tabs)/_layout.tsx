import { Tabs } from 'expo-router';
import React from 'react';
import { Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useNetworkStatus } from '@/hooks/use-network-status';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const { isOnline } = useNetworkStatus();
  const { t } = useTranslation('feed');

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
        headerShown: false,
        tabBarButton: HapticTab,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="house.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Discover',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="paperplane.fill" color={color} />,
        }}
        listeners={{
          tabPress: (e) => {
            if (!isOnline) {
              e.preventDefault();
              Alert.alert(
                'No Internet Connection',
                'Connect to the internet to discover mosques.',
                [{ text: 'OK' }],
              );
            }
          },
        }}
      />
      <Tabs.Screen
        name="feed"
        options={{
          title: t('tab'),
          tabBarIcon: ({ color }) => <MaterialIcons size={28} name="forum" color={color} />,
        }}
        listeners={{
          tabPress: (e) => {
            if (!isOnline) {
              e.preventDefault();
              Alert.alert(
                'No Internet Connection',
                'Connect to the internet to view the feed.',
                [{ text: 'OK' }],
              );
            }
          },
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          tabBarIcon: ({ color }) => <MaterialIcons size={28} name="more-horiz" color={color} />,
        }}
      />
    </Tabs>
  );
}
