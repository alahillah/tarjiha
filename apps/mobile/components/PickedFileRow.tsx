import { Pressable, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Text } from '@tarjiha/ui';

/**
 * A picked-but-not-yet-uploaded evidence file, shown in a removable row.
 * Shared by the Sheikh application and mosque claim screens so their
 * multi-file pickers look and behave identically.
 */
export function PickedFileRow({ name, onRemove }: { name: string; onRemove: () => void }) {
  const { theme } = useUnistyles();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        padding: theme.spacing.md,
        borderRadius: theme.radii.md,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
      }}
    >
      <MaterialIcons name="attach-file" size={18} color={theme.colors.brand} />
      <Text variant="bodyMuted" numberOfLines={1} style={{ flex: 1 }}>
        {name}
      </Text>
      <Pressable onPress={onRemove} hitSlop={8}>
        <MaterialIcons name="close" size={18} color={theme.colors.textMuted} />
      </Pressable>
    </View>
  );
}
