import { Fragment } from 'react';
import { Text as RNText, type TextStyle, type StyleProp } from 'react-native';

// Characters the KFGQPC Uthmanic Hafs font has no glyph for; iOS won't
// fall back automatically, so we render these with the system Arabic font
// inline while the rest of the run uses the Mushaf font.
const FALLBACK_CHARS = /([،؛؟])/;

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
          <RNText key={i} style={[{ fontFamily: undefined }, fallbackStyle]}>
            {part}
          </RNText>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </RNText>
  );
}
