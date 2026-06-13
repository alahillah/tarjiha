import { Text as RNText, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { MeasureLine, useLineEm } from '@/components/quran/line-metrics';
import type { ReadingPalette } from '@/components/quran/reading-theme';
import surahs from '@/data/surahs.json';

/**
 * Ornamental surah-name banner, drawn (not bitmapped) so it themes with the
 * reading palette: a double-ruled frame with diamond finials, the surah name
 * centered in the mushaf font. Plain RNText on purpose — the ui Text variants
 * carry Latin lineHeights that clip the tall KFGQPC ascenders.
 */
export function SurahHeader({
  surah,
  height,
  width,
  fontSize,
  palette,
}: {
  surah: number;
  height: number;
  /** Usable line width, for fitting the title inside the frame. */
  width: number;
  fontSize: number;
  palette: ReadingPalette;
}) {
  // Fully vocalised name so it matches the harakat on the "سُورَةُ" prefix
  // (the genitive form is correct in idafa after سورة); plain name as fallback.
  const meta = surahs.find((s) => s.id === surah);
  const name = meta?.nameArabicVowelled ?? meta?.nameArabic ?? '';
  const title = `سُورَةُ ${name}`;
  const em = useLineEm(title);
  const frameHeight = Math.min(height - 4, 44);
  // Keep the title clear of the frame rules and corner finials, and keep its
  // ink (≈1.5 em top to bottom in this font) inside the frame height.
  const fittedSize = Math.min(
    fontSize,
    em ? (width - 64) / em : fontSize,
    (frameHeight - 6) / 1.5,
  );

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
        {em == null ? <MeasureLine text={title} /> : null}
        <RNText
          allowFontScaling={false}
          style={{
            fontFamily: 'UthmanicHafs',
            fontSize: fittedSize,
            color: palette.ink,
            textAlign: 'center',
            writingDirection: 'rtl',
          }}
          numberOfLines={1}
        >
          {title}
        </RNText>
      </View>
    </View>
  );
}
