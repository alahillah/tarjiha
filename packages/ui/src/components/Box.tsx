import { forwardRef, useMemo } from 'react';
import { View, type ViewProps, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';

import type { AppTheme } from '../theme';

type Spacing = keyof AppTheme['spacing'];
type Radii = keyof AppTheme['radii'];
type ColorKey = keyof AppTheme['colors'];

export interface BoxProps extends ViewProps {
  padding?: Spacing;
  paddingX?: Spacing;
  paddingY?: Spacing;
  margin?: Spacing;
  marginX?: Spacing;
  marginY?: Spacing;
  gap?: Spacing;
  radius?: Radii;
  bg?: ColorKey;
  borderColor?: ColorKey;
  borderWidth?: number;
  flex?: number;
}

/**
 * Themed view primitive. Accepts spacing/color tokens by name and resolves
 * them against the active Tarjiha theme. Use for layout containers; reach
 * for `Stack` for a flex row/column with gap.
 */
export const Box = forwardRef<View, BoxProps>(function Box(
  {
    padding,
    paddingX,
    paddingY,
    margin,
    marginX,
    marginY,
    gap,
    radius,
    bg,
    borderColor,
    borderWidth,
    flex,
    style,
    ...rest
  },
  ref,
) {
  const { theme } = useUnistyles();
  const computed = useMemo<ViewStyle>(() => {
    const s: ViewStyle = {};
    if (padding !== undefined) s.padding = theme.spacing[padding];
    if (paddingX !== undefined) s.paddingHorizontal = theme.spacing[paddingX];
    if (paddingY !== undefined) s.paddingVertical = theme.spacing[paddingY];
    if (margin !== undefined) s.margin = theme.spacing[margin];
    if (marginX !== undefined) s.marginHorizontal = theme.spacing[marginX];
    if (marginY !== undefined) s.marginVertical = theme.spacing[marginY];
    if (gap !== undefined) s.gap = theme.spacing[gap];
    if (radius !== undefined) s.borderRadius = theme.radii[radius];
    if (bg !== undefined) s.backgroundColor = theme.colors[bg];
    if (borderColor !== undefined) s.borderColor = theme.colors[borderColor];
    if (borderWidth !== undefined) s.borderWidth = borderWidth;
    if (flex !== undefined) s.flex = flex;
    return s;
  }, [
    theme,
    padding,
    paddingX,
    paddingY,
    margin,
    marginX,
    marginY,
    gap,
    radius,
    bg,
    borderColor,
    borderWidth,
    flex,
  ]);

  return <View ref={ref} style={[computed, style]} {...rest} />;
});
