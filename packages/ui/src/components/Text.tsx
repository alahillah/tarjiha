import { forwardRef, useMemo } from 'react';
import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';

import type { AppTheme } from '../theme';

type FontSize = keyof AppTheme['fontSizes'];
type FontWeight = keyof AppTheme['fontWeights'];
type LineHeight = keyof AppTheme['lineHeights'];
type ColorKey = keyof AppTheme['colors'];
type Tracking = keyof AppTheme['type']['tracking'];

export type TextVariant =
  | 'displayLg'
  | 'displayMd'
  | 'headingLg'
  | 'headingMd'
  | 'headingSm'
  | 'body'
  | 'bodyMuted'
  | 'caption'
  | 'label';

const variantMap: Record<
  TextVariant,
  {
    size: FontSize;
    weight: FontWeight;
    color: ColorKey;
    lineHeight: LineHeight;
    tracking?: Tracking;
  }
> = {
  displayLg: { size: '4xl', weight: 'bold', color: 'text', lineHeight: '4xl', tracking: 'tighter' },
  displayMd: { size: '3xl', weight: 'bold', color: 'text', lineHeight: '3xl', tracking: 'tight' },
  headingLg: { size: '2xl', weight: 'semibold', color: 'text', lineHeight: '2xl', tracking: 'tight' },
  headingMd: { size: 'xl', weight: 'semibold', color: 'text', lineHeight: 'xl', tracking: 'snug' },
  headingSm: { size: 'lg', weight: 'semibold', color: 'text', lineHeight: 'lg', tracking: 'snug' },
  body: { size: 'md', weight: 'regular', color: 'text', lineHeight: 'md' },
  bodyMuted: { size: 'md', weight: 'regular', color: 'textMuted', lineHeight: 'md' },
  caption: { size: 'sm', weight: 'regular', color: 'textMuted', lineHeight: 'sm' },
  label: { size: 'sm', weight: 'medium', color: 'text', lineHeight: 'sm', tracking: 'wide' },
};

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  color?: ColorKey;
  weight?: FontWeight;
  size?: FontSize;
  tracking?: Tracking;
  align?: 'auto' | 'left' | 'right' | 'center' | 'justify';
}

/**
 * Themed Text primitive with semantic variants. Override individual props
 * (color/size/weight/align) to deviate from a variant without losing the rest.
 * `align="auto"` is the RTL-aware default.
 */
export const Text = forwardRef<RNText, TextProps>(function Text(
  { variant = 'body', color, weight, size, tracking, align, style, ...rest },
  ref,
) {
  const { theme } = useUnistyles();
  const computed = useMemo<TextStyle>(() => {
    const v = variantMap[variant];
    const track = tracking ?? v.tracking;
    const s: TextStyle = {
      fontSize: theme.fontSizes[size ?? v.size],
      lineHeight: theme.lineHeights[v.lineHeight],
      fontWeight: theme.fontWeights[weight ?? v.weight] as TextStyle['fontWeight'],
      color: theme.colors[color ?? v.color],
      textAlign: align ?? 'auto',
    };
    if (track) s.letterSpacing = theme.type.tracking[track];
    if (theme.fonts.body) s.fontFamily = theme.fonts.body;
    return s;
  }, [theme, variant, color, weight, size, tracking, align]);

  return <RNText ref={ref} style={[computed, style]} {...rest} />;
});
