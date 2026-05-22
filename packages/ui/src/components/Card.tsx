import { forwardRef } from 'react';
import { View, type ViewProps } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

export type CardElevation = 'none' | 'low' | 'medium';

export interface CardProps extends ViewProps {
  elevation?: CardElevation;
  padded?: boolean;
}

/**
 * Surface container with rounded corners, subtle border, and optional
 * elevation. Use for grouping related content (mosque card, prayer card).
 */
export const Card = forwardRef<View, CardProps>(function Card(
  { elevation = 'low', padded = true, style, ...rest },
  ref,
) {
  styles.useVariants({ elevation, padded });
  return <View ref={ref} style={[styles.card, style]} {...rest} />;
});

const styles = StyleSheet.create((theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    variants: {
      padded: {
        true: { padding: theme.spacing.lg },
        false: {},
      },
      elevation: {
        none: {},
        low: {
          shadowColor: '#000',
          shadowOpacity: 0.06,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 2 },
          elevation: 1,
        },
        medium: {
          shadowColor: '#000',
          shadowOpacity: 0.12,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 3,
        },
      },
    },
  },
}));
