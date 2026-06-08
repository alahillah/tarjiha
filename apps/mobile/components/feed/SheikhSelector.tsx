import { Modal, Pressable, FlatList, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Box, Stack, Text } from '@tarjiha/ui';

import { pickI18n, type AvailableSheikh } from '@/lib/feed';

interface Props {
  visible: boolean;
  sheikhs: AvailableSheikh[];
  onSelect: (sheikh: AvailableSheikh | null) => void;
  onClose: () => void;
}

export function SheikhSelector({ visible, sheikhs, onSelect, onClose }: Props) {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <Box paddingX="xl" paddingY="lg" gap="md">
          <View
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Text variant="headingMd">{t('post.selectSheikh')}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" hitSlop={12}>
              <MaterialIcons name="close" size={24} color={theme.colors.text} />
            </Pressable>
          </View>
        </Box>

        <FlatList
          data={[null, ...sheikhs]}
          keyExtractor={(item) => item?.user_id ?? 'any'}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 40 }}
          renderItem={({ item }) => {
            if (item === null) {
              return (
                <Pressable
                  onPress={() => {
                    onSelect(null);
                    onClose();
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => ({
                    padding: 16,
                    borderRadius: 12,
                    backgroundColor: pressed ? theme.colors.surfaceMuted : theme.colors.surface,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                  })}
                >
                  <Stack gap="xs">
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <MaterialIcons name="groups" size={22} color={theme.colors.brand} />
                      <Text variant="body" style={{ fontWeight: '600' }}>
                        {t('post.anySheikh')}
                      </Text>
                    </View>
                  </Stack>
                </Pressable>
              );
            }

            const spec = pickI18n(item.specialization, i18n.language);
            return (
              <Pressable
                onPress={() => {
                  onSelect(item);
                  onClose();
                }}
                accessibilityRole="button"
                style={({ pressed }) => ({
                  padding: 16,
                  borderRadius: 12,
                  backgroundColor: pressed ? theme.colors.surfaceMuted : theme.colors.surface,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                })}
              >
                <Stack gap="xs">
                  <Text variant="body" style={{ fontWeight: '600' }}>
                    {item.display_name}
                  </Text>
                  {spec ? (
                    <Text variant="caption" color="textMuted">
                      {spec}
                    </Text>
                  ) : null}
                  <Text variant="caption" color="brand">
                    {t('post.pendingCount', { count: item.pending_questions_count })}
                  </Text>
                </Stack>
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}
