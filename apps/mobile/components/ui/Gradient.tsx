import { useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export type GradientPoint = { x: number; y: number };

export interface GradientProps {
  /** Stop colors, evenly spaced unless `locations` is given. */
  colors: readonly string[];
  /** Optional 0..1 stop positions, one per color. */
  locations?: readonly number[];
  /** Gradient vector in unit-square coords. Default: top → bottom. */
  start?: GradientPoint;
  end?: GradientPoint;
  /** Rounds the painted fill (match the parent's radius for clean corners). */
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * A pure-SVG linear gradient fill that paints behind its children — no native
 * rebuild (uses the already-installed react-native-svg). Renders an absolutely
 * positioned `Svg` rect under the content so it can wrap cards, the hero, or a
 * shimmer band interchangeably.
 */
export function Gradient({
  colors,
  locations,
  start = { x: 0, y: 0 },
  end = { x: 0, y: 1 },
  borderRadius = 0,
  style,
  children,
}: GradientProps) {
  // SVG ids must be selector-safe; React's useId yields ":r0:"-style strings.
  const id = `grad-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const lastIndex = Math.max(1, colors.length - 1);

  return (
    <View style={style}>
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id={id} x1={start.x} y1={start.y} x2={end.x} y2={end.y}>
            {colors.map((color, i) => (
              <Stop
                key={i}
                offset={locations?.[i] ?? i / lastIndex}
                stopColor={color}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          rx={borderRadius}
          ry={borderRadius}
          fill={`url(#${id})`}
        />
      </Svg>
      {children}
    </View>
  );
}
