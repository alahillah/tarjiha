import { View } from 'react-native';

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

// Pure-RN "ring" that doesn't need react-native-svg (avoids requiring a
// native rebuild of the dev client). We render a circular background
// disk in the brand-soft color, then a circular "fill" disk on top
// whose diameter grows with progress, and a final inner disk in the
// background color to leave only the ring-shaped band visible.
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
  const ratio = Math.min(1, Math.max(0, count / Math.max(1, total)));
  const ringColor = done ? doneColor : color;

  // Background ring is a circle in trackColor with an inner cut-out
  // (smaller circle in the surface color). Progress is shown by a
  // colored arc-approximation: we overlay a filled circle in ringColor
  // and clip its bottom with a half-height mask. To keep it simple and
  // dependency-free, use a circular fill whose vertical extent grows
  // with progress (looks like a beaker filling) — surrounded by the
  // ring band so it still reads as a counter ring.
  const innerSize = size - stroke * 2;

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: trackColor,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: size * ratio,
            backgroundColor: ringColor,
            opacity: 0.85,
          }}
        />
        <View
          style={{
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
            backgroundColor: 'transparent',
            borderWidth: stroke,
            borderColor: 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 4,
              borderRadius: innerSize / 2,
              backgroundColor: 'rgba(0,0,0,0)',
            }}
          >
            <Text
              variant="body"
              style={{
                color: textColor,
                fontWeight: '700',
                fontSize: 16,
                lineHeight: 20,
              }}
            >
              {count}
            </Text>
            <Text
              variant="caption"
              style={{
                color: textColor,
                opacity: 0.7,
                fontSize: 11,
                lineHeight: 13,
              }}
            >
              / {total}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
