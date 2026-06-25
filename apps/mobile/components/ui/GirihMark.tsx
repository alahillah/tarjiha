import { type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export interface GirihMarkProps {
  size?: number;
  color?: string;
  opacity?: number;
  /** Solid fill vs. line-drawn outline (default outline — calmer constellation). */
  filled?: boolean;
  strokeWidth?: number;
  /** Inner/outer radius ratio. ~0.54 reads as a classic 8-point khatam star. */
  innerRatio?: number;
  /** Whole-mark rotation in degrees. */
  rotation?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The brand's geometric motif: an 8-point girih (khatam) star, the foundational
 * unit of Islamic geometric ornament. Used filled as a small accent or, at low
 * opacity and outlined, scattered as the hero's night "constellation".
 */
export function GirihMark({
  size = 24,
  color = '#ffffff',
  opacity = 1,
  filled = false,
  strokeWidth = 1.25,
  innerRatio = 0.54,
  rotation = 0,
  style,
}: GirihMarkProps) {
  const points = 8;
  const cx = size / 2;
  const cy = size / 2;
  const outer = size / 2 - (filled ? 0 : strokeWidth);
  const inner = outer * innerRatio;
  const step = Math.PI / points;
  const rot = (rotation * Math.PI) / 180;

  let d = '';
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = i * step - Math.PI / 2 + rot;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)} `;
  }
  d += 'Z';

  return (
    <Svg width={size} height={size} style={style} opacity={opacity}>
      <Path
        d={d}
        fill={filled ? color : 'none'}
        stroke={filled ? 'none' : color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    </Svg>
  );
}
