import {
  fontSizes,
  fontWeights,
  fonts,
  lineHeights,
  motion,
  palette,
  radii,
  shadows,
  spacing,
  type,
} from './tokens';

/**
 * Tarjiha theme shape. Identical structure for light & dark — only
 * `colors` differs. Components type-check against `AppTheme`.
 */
const sharedTheme = {
  spacing,
  radii,
  fontSizes,
  lineHeights,
  fontWeights,
  fonts,
  palette,
  motion,
  shadows,
  type,
} as const;

export const lightTheme = {
  ...sharedTheme,
  name: 'light' as const,
  colors: {
    // Surfaces
    background: palette.neutral50,
    surface: palette.neutral0,
    surfaceMuted: palette.neutral100,
    surfaceInverse: palette.neutral900,

    // Text
    text: palette.neutral900,
    textMuted: palette.neutral600,
    textOnBrand: palette.neutral0,
    textInverse: palette.neutral0,

    // Borders
    border: palette.neutral200,
    borderStrong: palette.neutral300,

    // Brand
    brand: palette.green500,
    brandStrong: palette.green700,
    brandSoft: palette.green100,
    accent: palette.gold500,
    accentSoft: palette.gold100,

    // Semantic
    success: palette.green500,
    warning: palette.amber500,
    danger: palette.red500,
    info: palette.blue500,

    overlay: 'rgba(0,0,0,0.4)',
    transparent: 'transparent',
  },
};

export const darkTheme = {
  ...sharedTheme,
  name: 'dark' as const,
  colors: {
    background: palette.neutral950,
    surface: palette.neutral900,
    surfaceMuted: palette.neutral800,
    surfaceInverse: palette.neutral50,

    text: palette.neutral50,
    textMuted: palette.neutral300,
    textOnBrand: palette.neutral0,
    textInverse: palette.neutral900,

    border: palette.neutral700,
    borderStrong: palette.neutral600,

    brand: palette.green400,
    brandStrong: palette.green300,
    brandSoft: palette.green800,
    accent: palette.gold300,
    accentSoft: palette.gold700,

    success: palette.green400,
    warning: palette.amber500,
    danger: palette.red500,
    info: palette.blue500,

    overlay: 'rgba(0,0,0,0.6)',
    transparent: 'transparent',
  },
};

export const themes = {
  light: lightTheme,
  dark: darkTheme,
} as const;

export type AppTheme = typeof lightTheme;
export type AppThemes = typeof themes;
export type AppThemeName = keyof AppThemes;
