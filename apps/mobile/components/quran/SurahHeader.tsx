import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { Text } from '@tarjiha/ui';

import type { ReadingPalette } from '@/components/quran/reading-theme';
import surahs from '@/data/surahs.json';

/**
 * Ornamental surah-name banner, drawn (not bitmapped) so it themes with the
 * reading palette: a double-ruled frame with diamond finials, the surah name
 * centered in the mushaf font.
 */
export function SurahHeader({
  surah,
  height,
  fontSize,
  palette,
}: {
  surah: number;
  height: number;
  fontSize: number;
  palette: ReadingPalette;
}) {
  const name = surahs.find((s) => s.id === surah)?.nameArabic ?? '';
  const frameHeight = Math.min(height - 4, 44);

  return (
    <View style={{ height, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: '100%', height: frameHeight, justifyContent: 'center' }}>
        <Svg
          width="100%"
          height={frameHeight}
          viewBox={`0 0 320 ${frameHeight}`}
          preserveAspectRatio="none"
          style={{ position: 'absolute' }}
        >
          <Rect
            x={10}
            y={3}
            width={300}
            height={frameHeight - 6}
            rx={(frameHeight - 6) / 2}
            stroke={palette.marker}
            strokeWidth={1.4}
            fill="none"
          />
          <Rect
            x={14}
            y={6.5}
            width={292}
            height={frameHeight - 13}
            rx={(frameHeight - 13) / 2}
            stroke={palette.marker}
            strokeWidth={0.6}
            fill="none"
          />
          <Path
            d={`M 10 ${frameHeight / 2} l 5 -5 l 5 5 l -5 5 Z`}
            fill={palette.marker}
            transform="translate(-9, 0)"
          />
          <Path
            d={`M 300 ${frameHeight / 2} l 5 -5 l 5 5 l -5 5 Z`}
            fill={palette.marker}
            transform="translate(9, 0)"
          />
        </Svg>
        <Text
          style={{
            fontFamily: 'UthmanicHafs',
            fontSize,
            color: palette.ink,
            textAlign: 'center',
            writingDirection: 'rtl',
          }}
          numberOfLines={1}
        >
          {`سُورَةُ ${name}`}
        </Text>
      </View>
    </View>
  );
}
