import { forwardRef, useMemo } from 'react';
import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';

import type { AppTheme } from '../theme';

type FontSize = keyof AppTheme['fontSizes'];
type FontWeight = keyof AppTheme['fontWeights'];
type LineHeight = keyof AppTheme['lineHeights'];
type ColorKey = keyof AppTheme['colors'];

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
  { size: FontSize; weight: FontWeight; color: ColorKey; lineHeight: LineHeight }
> = {
  displayLg: { size: '4xl', weight: 'bold', color: 'text', lineHeight: '4xl' },
  displayMd: { size: '3xl', weight: 'bold', color: 'text', lineHeight: '3xl' },
  headingLg: { size: '2xl', weight: 'semibold', color: 'text', lineHeight: '2xl' },
  headingMd: { size: 'xl', weight: 'semibold', color: 'text', lineHeight: 'xl' },
  headingSm: { size: 'lg', weight: 'semibold', color: 'text', lineHeight: 'lg' },
  body: { size: 'md', weight: 'regular', color: 'text', lineHeight: 'md' },
  bodyMuted: { size: 'md', weight: 'regular', color: 'textMuted', lineHeight: 'md' },
  caption: { size: 'sm', weight: 'regular', color: 'textMuted', lineHeight: 'sm' },
  label: { size: 'sm', weight: 'medium', color: 'text', lineHeight: 'sm' },
};

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  color?: ColorKey;
  weight?: FontWeight;
  size?: FontSize;
  align?: 'auto' | 'left' | 'right' | 'center' | 'justify';
}

/**
 * Themed Text primitive with semantic variants. Override individual props
 * (color/size/weight/align) to deviate from a variant without losing the rest.
 * `align="auto"` is the RTL-aware default.
 */
export const Text = forwardRef<RNText, TextProps>(function Text(
  { variant = 'body', color, weight, size, align, style, ...rest },
  ref,
) {
  const { theme } = useUnistyles();
  const computed = useMemo<TextStyle>(() => {
    const v = variantMap[variant];
    const s: TextStyle = {
      fontSize: theme.fontSizes[size ?? v.size],
      lineHeight: theme.lineHeights[v.lineHeight],
      fontWeight: theme.fontWeights[weight ?? v.weight] as TextStyle['fontWeight'],
      color: theme.colors[color ?? v.color],
      textAlign: align ?? 'auto',
    };
    if (theme.fonts.body) s.fontFamily = theme.fonts.body;
    return s;
  }, [theme, variant, color, weight, size, align]);

  return <RNText ref={ref} style={[computed, style]} {...rest} />;
});
