/**
 * Tarjiha design tokens — single source of truth for color, spacing,
 * radii, and typography. Consumed by themes (./themes.ts) and exposed to
 * components via Unistyles' `theme` argument.
 */

export const palette = {
  // Mosque-inspired green (brand primary)
  green50: '#e8f5ef',
  green100: '#c5e6d4',
  green200: '#9fd5b7',
  green300: '#74c298',
  green400: '#4eb37f',
  green500: '#0f7d5e',
  green600: '#0c6a4f',
  green700: '#09543f',
  green800: '#073f30',
  green900: '#042920',

  // Warm gold (accent — calligraphy / highlights)
  gold50: '#fbf6e6',
  gold100: '#f4e6b3',
  gold300: '#e0c054',
  gold500: '#c9a227',
  gold700: '#8f7218',

  // Neutrals (warm slate)
  neutral0: '#ffffff',
  neutral50: '#f7f8f7',
  neutral100: '#eef0ef',
  neutral200: '#dadedc',
  neutral300: '#b9bfbd',
  neutral400: '#8b9290',
  neutral500: '#666c6a',
  neutral600: '#4a504e',
  neutral700: '#343837',
  neutral800: '#222625',
  neutral900: '#0e1110',
  neutral950: '#070908',

  // Semantic
  red500: '#c0392b',
  amber500: '#e6a417',
  blue500: '#2c6fb5',
  transparent: 'transparent',
} as const;

export const spacing = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
  '4xl': 64,
} as const;

export const radii = {
  none: 0,
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const fontSizes = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  '2xl': 28,
  '3xl': 36,
  '4xl': 48,
} as const;

export const lineHeights = {
  xs: 16,
  sm: 20,
  md: 24,
  lg: 26,
  xl: 30,
  '2xl': 36,
  '3xl': 44,
  '4xl': 56,
} as const;

export const fontWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

/**
 * Font family stack. For now we rely on the platform default sans for Latin
 * and the platform's built-in Arabic/Urdu shaping. Phase 1 will swap these
 * for bundled Noto Naskh Arabic / Noto Nastaliq Urdu via expo-font.
 */
export const fonts: {
  body: string | undefined;
  heading: string | undefined;
  mono: string | undefined;
} = {
  body: undefined,
  heading: undefined,
  mono: undefined,
};

/**
 * Motion tokens — the app's animation grammar. Springs are authored against
 * Reanimated's `withSpring` config (damping/stiffness/mass); pick by intent:
 *  - `snappy`     critically damped, no overshoot → presses, toggles, badges.
 *  - `gentle`     soft settle, barely-there overshoot → entrances, layout.
 *  - `expressive` visible overshoot, reserved for the ONE hero moment.
 * Durations + the ease-out `standard` bezier feed `withTiming`. Keep enters
 * ≤300ms and animate transform/opacity only (60fps on the UI thread).
 */
export const motion = {
  duration: {
    fast: 120,
    base: 220,
    slow: 300,
  },
  spring: {
    snappy: { damping: 36, stiffness: 320, mass: 1 },
    gentle: { damping: 22, stiffness: 170, mass: 1 },
    expressive: { damping: 15, stiffness: 150, mass: 1 },
  },
  /** Ease-out cubic-bezier control points → `Easing.bezier(...standard)`. */
  easing: {
    standard: [0.22, 1, 0.36, 1] as const,
  },
} as const;

/**
 * Elevation tokens — a small, deliberate depth ramp so shadows stop being
 * ad-hoc. `glow` is a brand-tinted halo reserved for the luminous hero / CTAs.
 * Spread directly into a RN view style (`...theme.shadows.md`).
 */
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  lg: {
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  glow: {
    shadowColor: palette.green500,
    shadowOpacity: 0.3,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
} as const;

/**
 * Typographic finishing — letter-spacing (tracking) and line-height multipliers
 * the `Text` primitive applies per variant. Negative tracking tightens large
 * display/heading type the way a typographer would; body stays open & readable.
 */
export const type = {
  tracking: {
    tighter: -0.6,
    tight: -0.3,
    snug: -0.15,
    normal: 0,
    wide: 0.4,
  },
  leading: {
    tight: 1.1,
    snug: 1.25,
    normal: 1.35,
    relaxed: 1.45,
  },
} as const;

export type Palette = typeof palette;
export type Spacing = typeof spacing;
export type Radii = typeof radii;
export type Motion = typeof motion;
export type Shadows = typeof shadows;
export type TypeTokens = typeof type;
