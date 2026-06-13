import { Pressable } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

/**
 * Icon button for native-header headerLeft/headerRight slots.
 *
 * The fixed square frame matters: iOS 26 wraps bare header views in a
 * circular glass button, and an unframed icon glyph (text box ≠ ink box)
 * lands visibly off-center in that circle. An even, centered frame keeps the
 * ink optically centered on every OS version.
 */
export function HeaderIconButton({
  icon,
  color,
  onPress,
  label,
  size = 22,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  color: string;
  onPress: () => void;
  label: string;
  size?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: 30,
        height: 30,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <MaterialIcons name={icon} size={size} color={color} />
    </Pressable>
  );
}
