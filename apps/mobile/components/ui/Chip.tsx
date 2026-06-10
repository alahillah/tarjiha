import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Text } from '@tarjiha/ui';

interface ChipProps {
  label: string;
  active: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Single-select pill chip. Active chips are solid brand with a check so the
 * selection reads at a glance; inactive chips are quiet surface pills with a
 * hairline border. Used for category filters, language pickers, etc.
 */
export function Chip({ label, active, onPress, style }: ChipProps) {
  const { theme } = useUnistyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingHorizontal: 14,
          paddingVertical: theme.spacing.sm,
          borderRadius: theme.radii.pill,
          backgroundColor: active ? theme.colors.brand : theme.colors.surface,
          borderWidth: 1,
          borderColor: active ? theme.colors.brand : theme.colors.border,
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {active ? <MaterialIcons name="check" size={15} color={theme.colors.textOnBrand} /> : null}
      <Text
        variant="caption"
        style={{
          fontSize: 13,
          color: active ? theme.colors.textOnBrand : theme.colors.text,
          fontWeight: active ? '700' : '500',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
