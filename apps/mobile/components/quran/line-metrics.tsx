import { useSyncExternalStore } from 'react';
import { Text as RNText } from 'react-native';

/**
 * Runtime measurement of shaped mushaf-text widths.
 *
 * True justification needs each line's natural width in the actual text
 * engine (shaped Arabic widths can't be derived from character counts).
 * Strings are measured once via an invisible <Text onTextLayout> at a large
 * reference size and cached module-wide as em widths (points per point of
 * font size — advances scale linearly), so every page after the first
 * encounter of a line renders fitted text immediately. Self-measuring keeps
 * the math correct on both platforms and across content updates.
 */

const MEASURE_FONT_SIZE = 100;

const cache = new Map<string, number>();
const listeners = new Set<() => void>();

export function subscribeLineMetrics(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLineEm(text: string): number | undefined {
  return cache.get(text);
}

/** Measured width of `text` in em, or undefined until its MeasureLine lays out. */
export function useLineEm(text: string): number | undefined {
  return useSyncExternalStore(subscribeLineMetrics, () => cache.get(text));
}

function record(text: string, width: number) {
  if (cache.has(text)) return;
  cache.set(text, width / MEASURE_FONT_SIZE);
  for (const listener of listeners) listener();
}

/**
 * Invisible single-line measurer. Mount while useLineEm(text) is undefined;
 * the explicit oversized width keeps the line from ever wrapping so
 * onTextLayout reports the full natural advance width.
 */
export function MeasureLine({ text }: { text: string }) {
  return (
    <RNText
      pointerEvents="none"
      numberOfLines={1}
      allowFontScaling={false}
      onTextLayout={(e) => {
        const first = e.nativeEvent.lines[0];
        if (first) record(text, first.width);
      }}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: 10000,
        opacity: 0,
        fontFamily: 'UthmanicHafs',
        fontSize: MEASURE_FONT_SIZE,
        writingDirection: 'rtl',
      }}
    >
      {text}
    </RNText>
  );
}
