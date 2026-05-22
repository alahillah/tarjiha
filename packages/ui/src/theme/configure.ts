import { StyleSheet } from 'react-native-unistyles';

import { breakpoints, type AppBreakpoints } from './breakpoints';
import { themes, type AppThemes } from './themes';

/**
 * Register Tarjiha themes + breakpoints with Unistyles. Import this module
 * exactly once, as early as possible at the app entry — before any component
 * that calls StyleSheet.create runs.
 *
 * We DO NOT specify `initialTheme` because we pass `adaptiveThemes: true`,
 * which makes Unistyles auto-track the system color scheme.
 */
StyleSheet.configure({
  themes,
  breakpoints,
  settings: {
    adaptiveThemes: true,
  },
});

declare module 'react-native-unistyles' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface UnistylesThemes extends AppThemes {}
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface UnistylesBreakpoints extends AppBreakpoints {}
}
