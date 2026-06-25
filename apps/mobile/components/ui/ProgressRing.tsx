import { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useUnistyles } from 'react-native-unistyles';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface ProgressRingProps {
  /** Fraction filled, 0..1. */
  progress: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  /** Centered content (e.g. the countdown). */
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * A countdown arc that sweeps to its new value with a single ease-out tween
 * (driven on the UI thread via animatedProps, so the stroke updates at 60fps
 * without re-rendering React). Starts at 12 o'clock and fills clockwise.
 * Reduced-motion users get the value snapped, not animated.
 */
export function ProgressRing({
  progress,
  size = 132,
  strokeWidth = 8,
  color,
  trackColor,
  children,
  style,
}: ProgressRingProps) {
  const { theme } = useUnistyles();
  const reduced = useReducedMotion();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  const sv = useSharedValue(clamped);

  useEffect(() => {
    if (reduced) {
      sv.value = clamped;
      return;
    }
    sv.value = withTiming(clamped, {
      duration: theme.motion.duration.slow,
      easing: Easing.bezier(
        theme.motion.easing.standard[0],
        theme.motion.easing.standard[1],
        theme.motion.easing.standard[2],
        theme.motion.easing.standard[3],
      ),
    });
  }, [clamped, reduced, sv, theme.motion.duration.slow, theme.motion.easing.standard]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - sv.value),
  }));

  const center = size / 2;

  return (
    <View
      style={[
        { width: size, height: size, alignItems: 'center', justifyContent: 'center' },
        style,
      ]}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={trackColor ?? theme.colors.border}
          strokeWidth={strokeWidth}
          fill="none"
          opacity={0.4}
        />
        <AnimatedCircle
          cx={center}
          cy={center}
          r={radius}
          stroke={color ?? theme.colors.brand}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          animatedProps={animatedProps}
          rotation={-90}
          originX={center}
          originY={center}
        />
      </Svg>
      {children}
    </View>
  );
}
