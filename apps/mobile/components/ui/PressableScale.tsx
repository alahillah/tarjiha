import { useCallback } from 'react';
import {
  Platform,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useUnistyles } from 'react-native-unistyles';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type HapticStyle =
  | 'none'
  | 'selection'
  | 'light'
  | 'medium'
  | 'heavy'
  | 'soft'
  | 'rigid';

export interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  /** Target scale on press-in. Default 0.97 (a single, calm spring step). */
  scaleTo?: number;
  /** Haptic fired on press-in. Default 'light'; 'none' opts out. */
  haptic?: HapticStyle;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

function fireHaptic(style: HapticStyle) {
  // expo-haptics is a native module — no-op (and can throw) on web.
  if (style === 'none' || Platform.OS === 'web') return;
  try {
    if (style === 'selection') {
      void Haptics.selectionAsync().catch(() => {});
      return;
    }
    const map = {
      light: Haptics.ImpactFeedbackStyle.Light,
      medium: Haptics.ImpactFeedbackStyle.Medium,
      heavy: Haptics.ImpactFeedbackStyle.Heavy,
      soft: Haptics.ImpactFeedbackStyle.Soft,
      rigid: Haptics.ImpactFeedbackStyle.Rigid,
    } as const;
    void Haptics.impactAsync(map[style]).catch(() => {});
  } catch {
    // Unsupported platform — ignore.
  }
}

/**
 * The app's universal tappable surface: a single interruptible scale spring on
 * press + a calibrated haptic, replacing every raw opacity `Pressable`. Honors
 * the OS "Reduce Motion" setting (skips the transform, keeps the haptic). Pass
 * any `Pressable` prop (onPress, accessibility*, hitSlop…) straight through.
 */
export function PressableScale({
  scaleTo = 0.97,
  haptic = 'light',
  onPressIn,
  onPressOut,
  style,
  children,
  ...rest
}: PressableScaleProps) {
  const { theme } = useUnistyles();
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const spring = theme.motion.spring.snappy;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = useCallback(
    (e: GestureResponderEvent) => {
      if (!reduced) scale.value = withSpring(scaleTo, spring);
      fireHaptic(haptic);
      onPressIn?.(e);
    },
    [reduced, scale, scaleTo, spring, haptic, onPressIn],
  );

  const handlePressOut = useCallback(
    (e: GestureResponderEvent) => {
      if (!reduced) scale.value = withSpring(1, spring);
      onPressOut?.(e);
    },
    [reduced, scale, spring, onPressOut],
  );

  return (
    <AnimatedPressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[style, animatedStyle]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
