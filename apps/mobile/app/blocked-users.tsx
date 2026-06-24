import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, View } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';

import { Text } from '@tarjiha/ui';

import { Avatar } from '@/components/ui/Avatar';
import { listBlockedUsers, unblockUser, type UserBlock } from '@/lib/blocks';

export default function BlockedUsersScreen() {
  const { t } = useTranslation('more');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const [blocks, setBlocks] = useState<UserBlock[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setBlocks(await listBlockedUsers());
    } catch {
      /* keep stale */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUnblock = useCallback(
    (block: UserBlock) => {
      const name = block.display_name || t('blockedUsers.unknownUser');
      Alert.alert(t('blockedUsers.unblockTitle'), t('blockedUsers.unblockMessage', { name }), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('blockedUsers.unblock'),
          onPress: async () => {
            try {
              await unblockUser(block.blocked_id);
              setBlocks((prev) => prev.filter((b) => b.id !== block.id));
            } catch {
              Alert.alert(t('blockedUsers.unblockFailed'));
            }
          },
        },
      ]);
    },
    [t],
  );

  return (
    <>
      <Stack.Screen options={{ title: t('blockedUsers.title') }} />
      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.background }}>
          <ActivityIndicator color={theme.colors.brand} />
        </View>
      ) : blocks.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: theme.colors.background }}>
          <Text variant="bodyMuted" align="center">
            {t('blockedUsers.empty')}
          </Text>
        </View>
      ) : (
        <FlatList
          data={blocks}
          keyExtractor={(b) => b.id}
          style={{ flex: 1, backgroundColor: theme.colors.background }}
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
          renderItem={({ item }) => (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingHorizontal: 16,
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderBottomColor: theme.colors.border,
              }}
            >
              <Avatar name={item.display_name ?? '?'} size={40} />
              <Text variant="body" style={{ flex: 1 }}>
                {item.display_name || t('blockedUsers.unknownUser')}
              </Text>
              <Pressable
                onPress={() => handleUnblock(item)}
                accessibilityRole="button"
                style={({ pressed }) => ({
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: theme.radii.md,
                  backgroundColor: theme.colors.surface,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Text variant="label" style={{ fontSize: 13 }}>
                  {t('blockedUsers.unblock')}
                </Text>
              </Pressable>
            </View>
          )}
        />
      )}
    </>
  );
}
