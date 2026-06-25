import { useEffect, useState } from 'react';
import {
  View,
  type DimensionValue,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useUnistyles } from 'react-native-unistyles';

import { Gradient } from './Gradient';

interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: ViewStyle;
}

const SHIMMER_DURATION = 1150;

/**
 * Loading placeholder with a light highlight that sweeps across the block —
 * a more alive, premium read than a flat pulse. The sweep runs on the UI
 * thread (Reanimated) and degrades to a static muted block when the OS
 * "Reduce Motion" setting is on.
 */
export function Skeleton({ width = '100%', height = 14, radius = 8, style }: SkeletonProps) {
  const { theme } = useUnistyles();
  const reduced = useReducedMotion();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    progress.value = withRepeat(
      withTiming(1, { duration: SHIMMER_DURATION, easing: Easing.inOut(Easing.ease) }),
      -1,
      false,
    );
  }, [reduced, progress]);

  const bandStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(progress.value, [0, 1], [-measuredWidth, measuredWidth]) }],
  }));

  const highlight =
    theme.name === 'dark'
      ? (['rgba(255,255,255,0)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)'] as const)
      : (['rgba(255,255,255,0)', 'rgba(255,255,255,0.65)', 'rgba(255,255,255,0)'] as const);

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setMeasuredWidth(e.nativeEvent.layout.width)}
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: theme.colors.surfaceMuted,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {!reduced && measuredWidth > 0 ? (
        <Animated.View
          style={[
            { position: 'absolute', top: 0, bottom: 0, width: measuredWidth * 0.6 },
            bandStyle,
          ]}
        >
          <Gradient
            colors={highlight}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}
