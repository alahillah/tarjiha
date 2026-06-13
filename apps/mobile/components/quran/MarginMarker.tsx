import { Text as RNText, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { toArabicIndicDigits } from '@/components/quran/format';
import type { ReadingPalette } from '@/components/quran/reading-theme';
import type { PageMark } from '@/lib/quran/types';

/**
 * Margin medallion for juz / hizb / rub-el-hizb / sajdah marks, drawn in the
 * page's side gutter at the marked line — like the ornaments of the print.
 * Juz starts get an eight-pointed star with the juz number; hizb quarters get
 * the rub-el-hizb rosette; sajdah verses get the sajdah sign.
 */
export function MarginMarker({
  mark,
  size,
  palette,
}: {
  mark: PageMark;
  size: number;
  palette: ReadingPalette;
}) {
  if (mark.kind === 'juz' || mark.kind === 'hizb') {
    const label = toArabicIndicDigits(mark.n);
    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} viewBox="0 0 24 24" style={{ position: 'absolute' }}>
          <EightPointStar color={palette.marker} filled={mark.kind === 'juz'} />
        </Svg>
        <RNText
          allowFontScaling={false}
          style={{
            fontFamily: 'UthmanicHafs',
            fontSize: size * 0.42,
            color: mark.kind === 'juz' ? palette.page : palette.marker,
          }}
        >
          {label}
        </RNText>
      </View>
    );
  }

  // rub (quarter/half/three-quarter of hizb) and sajdah: glyph markers.
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <RNText allowFontScaling={false} style={{ fontSize: size * 0.8, color: palette.marker }}>
        {mark.kind === 'sajdah' ? '۩' : '۞'}
      </RNText>
    </View>
  );
}

function EightPointStar({ color, filled }: { color: string; filled: boolean }) {
  // Two overlapping squares (45° apart) approximated as a single path.
  return (
    <>
      <Path
        d="M12 1 L14.6 6.2 L20 4 L17.8 9.4 L23 12 L17.8 14.6 L20 20 L14.6 17.8 L12 23 L9.4 17.8 L4 20 L6.2 14.6 L1 12 L6.2 9.4 L4 4 L9.4 6.2 Z"
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={1.2}
      />
      {!filled ? <Circle cx={12} cy={12} r={7.2} stroke={color} strokeWidth={0.7} fill="none" /> : null}
    </>
  );
}
