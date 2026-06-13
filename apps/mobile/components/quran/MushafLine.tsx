import { memo } from 'react';
import { I18nManager, Text as RNText, View } from 'react-native';

import { BASMALAH_EM, SPACE_EM } from '@/components/quran/format';
import { MeasureLine, useLineEm } from '@/components/quran/line-metrics';
import type { ReadingPalette } from '@/components/quran/reading-theme';
import { SurahHeader } from '@/components/quran/SurahHeader';
import type { MushafLine as MushafLineData } from '@/lib/quran/types';

/**
 * One of the 15 lines of a mushaf page.
 *
 * Ayah lines render each qpc-hafs word as its own <Text> in a space-between
 * row — true justified lines exactly like the print, with per-word tap
 * targets for ayah actions. The row is direction-relative so words[0] is
 * always visually rightmost on both LTR and RTL devices.
 *
 * Sizing is measurement-driven (line-metrics): a line denser than the page
 * base size compresses to exactly fill the column, a sparser one keeps the
 * base size and justifies by stretching its word gaps — the same two moves
 * the print's calligraphy uses. allowFontScaling is off throughout: the
 * page geometry is fixed and the reader has its own font-size control.
 */

// Exact qpc-hafs basmalah (joined from the 1:1 words of the same script).
const BASMALAH = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';

export type WordPressHandler = (ayahKey: string) => void;

export const MushafLineView = memo(function MushafLineView({
  line,
  height,
  width,
  fontSize,
  palette,
  highlightKey,
  onWordPress,
}: {
  line: MushafLineData;
  height: number;
  /** Usable line width (page width minus padding) for measured fitting. */
  width: number;
  fontSize: number;
  palette: ReadingPalette;
  highlightKey: string | null;
  onWordPress?: WordPressHandler;
}) {
  const joined = line.t === 'ayah' ? line.w.map((word) => word.x).join(' ') : '';
  const em = useLineEm(joined);

  if (line.t === 'surah_name') {
    return (
      <SurahHeader
        surah={line.surah}
        height={height}
        width={width}
        fontSize={fontSize}
        palette={palette}
      />
    );
  }

  if (line.t === 'basmallah') {
    return (
      <View style={{ height, alignItems: 'center', justifyContent: 'center' }}>
        <RNText
          allowFontScaling={false}
          style={{
            fontFamily: 'UthmanicHafs',
            fontSize: Math.min(fontSize * 0.95, width / BASMALAH_EM),
            color: palette.ink,
            writingDirection: 'rtl',
          }}
          numberOfLines={1}
        >
          {BASMALAH}
        </RNText>
      </View>
    );
  }

  if (em == null) {
    return (
      <View style={{ height }}>
        <MeasureLine text={joined} />
      </View>
    );
  }

  // At `width / em` the words plus single spaces span the column exactly
  // (0.995 absorbs layout rounding); anything under base size leaves slack
  // that space-between spreads across the word gaps.
  const centered = !!line.c || line.w.length === 1;
  const lineFontSize = Math.min(fontSize, (width / em) * 0.995);
  return (
    <View
      style={{
        height,
        flexDirection: I18nManager.isRTL ? 'row' : 'row-reverse',
        alignItems: 'center',
        justifyContent: centered ? 'center' : 'space-between',
        gap: centered ? SPACE_EM * lineFontSize : 0,
      }}
    >
      {line.w.map((word, i) => {
        const highlighted = highlightKey != null && word.k === highlightKey;
        return (
          <RNText
            key={`${word.k}:${i}`}
            onPress={onWordPress ? () => onWordPress(word.k) : undefined}
            suppressHighlighting
            allowFontScaling={false}
            style={{
              fontFamily: 'UthmanicHafs',
              fontSize: lineFontSize,
              color: word.m ? palette.marker : palette.ink,
              writingDirection: 'rtl',
              // overflow:hidden clips Arabic ink that swings past the advance
              // width, so it is applied only while a highlight needs rounding.
              ...(highlighted
                ? {
                    backgroundColor: palette.highlight,
                    borderRadius: 4,
                    overflow: 'hidden' as const,
                  }
                : null),
            }}
          >
            {word.x}
          </RNText>
        );
      })}
    </View>
  );
});
