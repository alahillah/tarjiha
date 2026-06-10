import { Tabs } from 'expo-router';
import React from 'react';
import { Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { HapticTab } from '@/components/haptic-tab';
import { useNetworkStatus } from '@/hooks/use-network-status';

export default function TabLayout() {
  const { theme } = useUnistyles();
  const { isOnline } = useNetworkStatus();
  const { t } = useTranslation('feed');
  const { t: tCommon } = useTranslation('common');

  const requireNetwork = (e: { preventDefault: () => void }) => {
    if (!isOnline) {
      e.preventDefault();
      Alert.alert(tCommon('offline.title'), tCommon('offline.message'));
    }
  };

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.colors.brand,
        tabBarInactiveTintColor: theme.colors.textMuted,
        headerShown: false,
        tabBarButton: HapticTab,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: tCommon('tabs.home'),
          tabBarIcon: ({ color }) => <MaterialIcons size={28} name="home" color={color} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: tCommon('tabs.discover'),
          tabBarIcon: ({ color }) => (
            <MaterialIcons size={28} name="travel-explore" color={color} />
          ),
        }}
        listeners={{ tabPress: requireNetwork }}
      />
      <Tabs.Screen
        name="feed"
        options={{
          title: t('tab'),
          tabBarIcon: ({ color }) => <MaterialIcons size={28} name="forum" color={color} />,
        }}
        listeners={{ tabPress: requireNetwork }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: tCommon('tabs.more'),
          tabBarIcon: ({ color }) => <MaterialIcons size={28} name="more-horiz" color={color} />,
        }}
      />
    </Tabs>
  );
}
