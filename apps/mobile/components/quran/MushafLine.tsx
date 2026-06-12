import { memo } from 'react';
import { I18nManager, Text as RNText, View } from 'react-native';

import { fittedFontSize, lineLetterMass } from '@/components/quran/format';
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
  /** Usable line width (page width minus padding) for dense-line fitting. */
  width: number;
  fontSize: number;
  palette: ReadingPalette;
  highlightKey: string | null;
  onWordPress?: WordPressHandler;
}) {
  if (line.t === 'surah_name') {
    return (
      <SurahHeader surah={line.surah} height={height} fontSize={fontSize} palette={palette} />
    );
  }

  if (line.t === 'basmallah') {
    return (
      <View style={{ height, alignItems: 'center', justifyContent: 'center' }}>
        <RNText
          style={{
            fontFamily: 'UthmanicHafs',
            fontSize: fontSize * 0.95,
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

  const centered = !!line.c;
  const lineFontSize = fittedFontSize(fontSize, lineLetterMass(line.w), width);
  return (
    <View
      style={{
        height,
        flexDirection: I18nManager.isRTL ? 'row' : 'row-reverse',
        alignItems: 'center',
        justifyContent: centered ? 'center' : 'space-between',
        gap: centered ? lineFontSize * 0.45 : 0,
      }}
    >
      {line.w.map((word, i) => {
        const highlighted = highlightKey != null && word.k === highlightKey;
        return (
          <RNText
            key={`${word.k}:${i}`}
            onPress={onWordPress ? () => onWordPress(word.k) : undefined}
            suppressHighlighting
            style={{
              fontFamily: 'UthmanicHafs',
              fontSize: lineFontSize,
              color: word.m ? palette.marker : palette.ink,
              writingDirection: 'rtl',
              backgroundColor: highlighted ? palette.highlight : 'transparent',
              borderRadius: highlighted ? 4 : 0,
              overflow: 'hidden',
            }}
          >
            {word.x}
          </RNText>
        );
      })}
    </View>
  );
});
