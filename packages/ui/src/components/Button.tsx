import { forwardRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text as RNText,
  View,
  type PressableProps,
} from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

export const Button = forwardRef<View, ButtonProps>(function Button(
  {
    label,
    variant = 'primary',
    size = 'md',
    loading = false,
    leftIcon,
    rightIcon,
    fullWidth = false,
    disabled,
    ...rest
  },
  ref,
) {
  const isDisabled = disabled || loading;
  const { theme } = useUnistyles();
  styles.useVariants({ variant, size, disabled: isDisabled, fullWidth });

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [styles.container, pressed && !isDisabled && styles.pressed]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={resolveSpinnerColor(variant, theme)} />
      ) : (
        <>
          {leftIcon}
          <RNText style={styles.label}>{label}</RNText>
          {rightIcon}
        </>
      )}
    </Pressable>
  );
});

const resolveSpinnerColor = (
  variant: ButtonVariant,
  theme: { colors: { textOnBrand: string; brand: string; text: string } },
): string => {
  switch (variant) {
    case 'primary':
    case 'danger':
      return theme.colors.textOnBrand;
    case 'secondary':
      return theme.colors.text;
    default:
      return theme.colors.brand;
  }
};

const styles = StyleSheet.create((theme) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.transparent,
    variants: {
      variant: {
        primary: {
          backgroundColor: theme.colors.brand,
        },
        secondary: {
          backgroundColor: theme.colors.surfaceMuted,
          borderColor: theme.colors.border,
        },
        ghost: {
          backgroundColor: theme.colors.transparent,
        },
        danger: {
          backgroundColor: theme.colors.danger,
        },
      },
      size: {
        sm: {
          paddingVertical: theme.spacing.xs,
          paddingHorizontal: theme.spacing.md,
          minHeight: 32,
        },
        md: {
          paddingVertical: theme.spacing.sm,
          paddingHorizontal: theme.spacing.lg,
          minHeight: 44,
        },
        lg: {
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.xl,
          minHeight: 52,
        },
      },
      disabled: {
        true: { opacity: 0.5 },
        false: {},
      },
      fullWidth: {
        true: { alignSelf: 'stretch' },
        false: { alignSelf: 'flex-start' },
      },
    },
  },
  pressed: {
    opacity: 0.85,
  },
  label: {
    fontWeight: theme.fontWeights.semibold,
    variants: {
      variant: {
        primary: { color: theme.colors.textOnBrand },
        secondary: { color: theme.colors.text },
        ghost: { color: theme.colors.brand },
        danger: { color: theme.colors.textOnBrand },
      },
      size: {
        sm: { fontSize: theme.fontSizes.sm },
        md: { fontSize: theme.fontSizes.md },
        lg: { fontSize: theme.fontSizes.lg },
      },
      disabled: { true: {}, false: {} },
      fullWidth: { true: {}, false: {} },
    },
  },
}));
