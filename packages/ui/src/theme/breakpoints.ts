/**
 * Tarjiha breakpoints (px). Phone-first; `md` ≈ tablet portrait,
 * `lg` ≈ tablet landscape / small laptop, `xl` ≈ desktop.
 */
export const breakpoints = {
  xs: 0,
  sm: 380,
  md: 768,
  lg: 1024,
  xl: 1440,
} as const;

export type AppBreakpoints = typeof breakpoints;
