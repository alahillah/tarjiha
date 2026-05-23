import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Text } from '@tarjiha/ui';

interface Props {
  count: number;
  total: number;
  size?: number;
  stroke?: number;
  color: string;
  trackColor: string;
  doneColor: string;
  textColor: string;
}

export function CountRing({
  count,
  total,
  size = 64,
  stroke = 5,
  color,
  trackColor,
  doneColor,
  textColor,
}: Props) {
  const done = count >= total;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.min(1, count / Math.max(1, total));
  const dashOffset = circumference * (1 - ratio);
  const ringColor = done ? doneColor : color;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={ringColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          fill="none"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text
        variant="body"
        style={{ color: textColor, fontWeight: '700', fontSize: 16, lineHeight: 20 }}
      >
        {count}
      </Text>
      <Text
        variant="caption"
        style={{ color: textColor, opacity: 0.6, fontSize: 11, lineHeight: 13 }}
      >
        / {total}
      </Text>
    </View>
  );
}
