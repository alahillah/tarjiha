import { forwardRef, useMemo } from 'react';
import { View, type ViewProps, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';

import type { AppTheme } from '../theme';

type Spacing = keyof AppTheme['spacing'];

export interface StackProps extends ViewProps {
  direction?: 'row' | 'column';
  gap?: Spacing;
  align?: 'flex-start' | 'center' | 'flex-end' | 'stretch' | 'baseline';
  justify?:
    | 'flex-start'
    | 'center'
    | 'flex-end'
    | 'space-between'
    | 'space-around'
    | 'space-evenly';
  wrap?: boolean;
  flex?: number;
}

/**
 * Flex row/column with token-based gap. Rows automatically flip in RTL
 * locales via React Native's I18nManager.
 */
export const Stack = forwardRef<View, StackProps>(function Stack(
  { direction = 'column', gap, align, justify, wrap, flex, style, ...rest },
  ref,
) {
  const { theme } = useUnistyles();
  const computed = useMemo<ViewStyle>(() => {
    const s: ViewStyle = { flexDirection: direction };
    if (gap !== undefined) s.gap = theme.spacing[gap];
    if (align !== undefined) s.alignItems = align;
    if (justify !== undefined) s.justifyContent = justify;
    if (wrap) s.flexWrap = 'wrap';
    if (flex !== undefined) s.flex = flex;
    return s;
  }, [theme, direction, gap, align, justify, wrap, flex]);

  return <View ref={ref} style={[computed, style]} {...rest} />;
});
