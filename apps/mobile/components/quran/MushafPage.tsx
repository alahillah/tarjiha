import { memo, useSyncExternalStore } from 'react';
import { I18nManager, Text as RNText, View } from 'react-native';

import { getHighlight, subscribeHighlight } from '@/components/quran/highlight-store';
import { MarginMarker } from '@/components/quran/MarginMarker';
import { MushafLineView, type WordPressHandler } from '@/components/quran/MushafLine';
import type { ReadingPalette } from '@/components/quran/reading-theme';
import surahs from '@/data/surahs.json';
import type { PageData, PageMark } from '@/lib/quran/types';
import {
  BASE_LINE_EM,
  LINES_PER_MUSHAF_PAGE,
  toArabicIndicDigits,
} from '@/components/quran/format';

/**
 * One mushaf page: corner labels (surah · juz), the 15 fixed-height lines,
 * and the centered Arabic-Indic page number — geometrically identical across
 * pages, true to the Madani print. The two ornamental opening pages (8 lines)
 * are vertically centered at the same line height.
 */

const HEADER_HEIGHT = 26;
const FOOTER_HEIGHT = 30;
const PAGE_PADDING_X = 14;

// The KFGQPC text already prints these glyphs inline at quarter / sajdah
// boundaries, so the matching margin medallion would be a second copy on the
// same line. Drawing it is only correct where the inline glyph is absent
// (e.g. quarters that fall on a surah's opening line). juz/hizb markers carry
// a number, not a glyph, so they always render alongside the inline sign.
const RUB_EL_HIZB = '۞'; // ۞
const SAJDAH_SIGN = '۩'; // ۩

function markDuplicatesInlineGlyph(mark: PageMark, lines: PageData['lines']): boolean {
  const glyph = mark.kind === 'rub' ? RUB_EL_HIZB : mark.kind === 'sajdah' ? SAJDAH_SIGN : null;
  if (!glyph) return false;
  const line = lines.find((l) => l.n === mark.line);
  return !!(line && line.t === 'ayah' && line.w.some((w) => w.x.includes(glyph)));
}

export function baseFontSize(pageWidth: number): number {
  return (pageWidth - PAGE_PADDING_X * 2) / BASE_LINE_EM;
}

export const MushafPageView = memo(function MushafPageView({
  data,
  width,
  height,
  palette,
  fontScale,
  onWordPress,
}: {
  data: PageData;
  width: number;
  height: number;
  palette: ReadingPalette;
  fontScale: number;
  onWordPress?: WordPressHandler;
}) {
  const highlight = useSyncExternalStore(subscribeHighlight, getHighlight);
  const highlightKey = highlight && highlight.page === data.p ? highlight.ayahKey : null;

  const fontSize = baseFontSize(width) * fontScale;
  const bodyHeight = height - HEADER_HEIGHT - FOOTER_HEIGHT;
  const lineHeight = bodyHeight / LINES_PER_MUSHAF_PAGE;

  const headerSurah = surahs.find((s) => s.id === data.su[0])?.nameArabic ?? '';

  return (
    <View
      style={{
        width,
        height,
        backgroundColor: palette.page,
        paddingHorizontal: PAGE_PADDING_X,
      }}
    >
      <View
        style={{
          height: HEADER_HEIGHT,
          flexDirection: 'row-reverse',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
        }}
      >
        <RNText
          allowFontScaling={false}
          style={{ fontFamily: 'UthmanicHafs', fontSize: 13, color: palette.muted }}
          numberOfLines={1}
        >
          {headerSurah}
        </RNText>
        <RNText
          allowFontScaling={false}
          style={{ fontFamily: 'UthmanicHafs', fontSize: 13, color: palette.muted }}
          numberOfLines={1}
        >
          {`الجزء ${toArabicIndicDigits(data.juz)}`}
        </RNText>
      </View>

      <View style={{ height: bodyHeight, justifyContent: 'center' }}>
        {data.lines.map((line) => (
          <MushafLineView
            key={line.n}
            line={line}
            height={lineHeight}
            width={width - PAGE_PADDING_X * 2}
            fontSize={fontSize}
            palette={palette}
            highlightKey={highlightKey}
            onWordPress={onWordPress}
          />
        ))}
      </View>

      <View style={{ height: FOOTER_HEIGHT, alignItems: 'center', justifyContent: 'center' }}>
        <RNText
          allowFontScaling={false}
          style={{ fontFamily: 'UthmanicHafs', fontSize: 14, color: palette.muted }}
        >
          {toArabicIndicDigits(data.p)}
        </RNText>
      </View>

      {data.marks?.map((mark, i) => {
        // Skip the medallion when its sign is already printed inline on the
        // line (otherwise the rub/sajdah glyph shows twice — once in the text,
        // once in the gutter).
        if (markDuplicatesInlineGlyph(mark, data.lines)) return null;
        const markerSize = 16;
        // Reading-start gutter: visually right in LTR layout, left when the
        // whole UI is RTL-mirrored by I18nManager.
        const gutter = { [I18nManager.isRTL ? 'left' : 'right']: 0 } as const;
        return (
          <View
            key={`${mark.kind}-${mark.n}-${i}`}
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: HEADER_HEIGHT + (mark.line - 1 + 0.5) * lineHeight - markerSize / 2,
              ...gutter,
            }}
          >
            <MarginMarker mark={mark} size={markerSize} palette={palette} />
          </View>
        );
      })}
    </View>
  );
});
