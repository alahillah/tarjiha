import { Fragment } from 'react';
import { Platform, Text as RNText, type TextStyle, type StyleProp } from 'react-native';

// Characters the KFGQPC Uthmanic Hafs font has no glyph for (Mushaf
// typography uses tajweed waqf signs instead of punctuation). iOS does
// NOT auto-fall back to the system font for missing glyphs in a custom
// font, so we render these characters inline with an explicit system
// Arabic font. `fontFamily: undefined` is not enough because nested
// <Text> inherits the parent fontFamily.
const FALLBACK_CHARS = /([،؛؟])/;

const SYSTEM_ARABIC_FONT = Platform.select({
  ios: 'Geeza Pro',
  android: 'sans-serif',
  default: 'System',
});

interface Props {
  text: string;
  style?: StyleProp<TextStyle>;
  fallbackStyle?: StyleProp<TextStyle>;
}

export function QuranicText({ text, style, fallbackStyle }: Props) {
  const parts = text.split(FALLBACK_CHARS);
  return (
    <RNText style={style}>
      {parts.map((part, i) =>
        FALLBACK_CHARS.test(part) ? (
          <RNText key={i} style={[{ fontFamily: SYSTEM_ARABIC_FONT }, fallbackStyle]}>
            {part}
          </RNText>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </RNText>
  );
}
