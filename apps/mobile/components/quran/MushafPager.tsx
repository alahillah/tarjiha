import {
  forwardRef,
  memo,
  useCallback,
  useImperativeHandle,
  useRef,
  useSyncExternalStore,
} from 'react';
import { FlatList, Pressable, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import * as Haptics from 'expo-haptics';

import { MushafPageView } from '@/components/quran/MushafPage';
import { PageDownloadPrompt } from '@/components/quran/PageDownloadPrompt';
import type { ReadingPalette } from '@/components/quran/reading-theme';
import type { WordPressHandler } from '@/components/quran/MushafLine';
import { useQuranPage } from '@/hooks/use-quran-page';
import { getDownloadState, subscribeDownloads } from '@/lib/quran/download-manager';
import type { QuranManifest } from '@/lib/quran/types';
import { TOTAL_MUSHAF_PAGES } from '@/lib/quran/types';

/**
 * The 604-page mushaf pager.
 *
 * Pages advance right-to-left (turning a physical mushaf) in EVERY locale.
 * Instead of relying on RN's inconsistent RTL horizontal-list behavior, the
 * list is laid out plain LTR and mirrored with scaleX:-1 (each item mirrors
 * itself back). Offsets, scrollToIndex and momentum math stay LTR underneath;
 * index i ↔ mushaf page i+1.
 */

const PAGE_NUMBERS = Array.from({ length: TOTAL_MUSHAF_PAGES }, (_, i) => i + 1);

const MIRROR = { transform: [{ scaleX: -1 }] } as const;

export type MushafPagerHandle = {
  scrollToPage: (page: number, animated?: boolean) => void;
};

export type PagerWordPressHandler = (ayahKey: string, page: number) => void;

type PagerItemProps = {
  page: number;
  width: number;
  height: number;
  palette: ReadingPalette;
  fontScale: number;
  manifest: QuranManifest | null;
  onWordPress?: PagerWordPressHandler;
  onCenterTap?: () => void;
};

const PagerItem = memo(function PagerItem({
  page,
  width,
  height,
  palette,
  fontScale,
  manifest,
  onWordPress,
  onCenterTap,
}: PagerItemProps) {
  // Re-resolve missing pages when a download completes (number snapshot —
  // React bails out when unchanged, so progress ticks don't re-render pages).
  const completions = useSyncExternalStore(
    subscribeDownloads,
    () => getDownloadState().completions,
  );
  const pageState = useQuranPage(page, completions);
  const handleWordPress: WordPressHandler | undefined = onWordPress
    ? (ayahKey) => onWordPress(ayahKey, page)
    : undefined;

  return (
    <Pressable onPress={onCenterTap} style={[{ width, height }, MIRROR]}>
      {pageState.state === 'ready' ? (
        <MushafPageView
          data={pageState.data}
          width={width}
          height={height}
          palette={palette}
          fontScale={fontScale}
          onWordPress={handleWordPress}
        />
      ) : pageState.state === 'missing' ? (
        <PageDownloadPrompt
          page={page}
          width={width}
          height={height}
          palette={palette}
          manifest={manifest}
        />
      ) : (
        <View style={{ width, height, backgroundColor: palette.page }} />
      )}
    </Pressable>
  );
});

export const MushafPager = forwardRef<
  MushafPagerHandle,
  {
    initialPage: number;
    width: number;
    height: number;
    palette: ReadingPalette;
    fontScale: number;
    manifest: QuranManifest | null;
    onPageSettled: (page: number) => void;
    onWordPress?: PagerWordPressHandler;
    onCenterTap?: () => void;
  }
>(function MushafPager(
  {
    initialPage,
    width,
    height,
    palette,
    fontScale,
    manifest,
    onPageSettled,
    onWordPress,
    onCenterTap,
  },
  ref,
) {
  const listRef = useRef<FlatList<number>>(null);
  const lastSettledRef = useRef(initialPage);

  const clampedInitial = Math.min(TOTAL_MUSHAF_PAGES, Math.max(1, initialPage));

  useImperativeHandle(
    ref,
    () => ({
      scrollToPage: (page: number, animated = true) => {
        const index = Math.min(TOTAL_MUSHAF_PAGES, Math.max(1, page)) - 1;
        listRef.current?.scrollToIndex({ index, animated });
      },
    }),
    [],
  );

  const handleMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offset = event.nativeEvent.contentOffset.x;
      const page = Math.min(TOTAL_MUSHAF_PAGES, Math.max(1, Math.round(offset / width) + 1));
      if (page !== lastSettledRef.current) {
        lastSettledRef.current = page;
        void Haptics.selectionAsync();
        onPageSettled(page);
      }
    },
    [onPageSettled, width],
  );

  const renderItem = useCallback(
    ({ item }: { item: number }) => (
      <PagerItem
        page={item}
        width={width}
        height={height}
        palette={palette}
        fontScale={fontScale}
        manifest={manifest}
        onWordPress={onWordPress}
        onCenterTap={onCenterTap}
      />
    ),
    [width, height, palette, fontScale, manifest, onWordPress, onCenterTap],
  );

  return (
    <FlatList
      ref={listRef}
      data={PAGE_NUMBERS}
      keyExtractor={(page) => String(page)}
      renderItem={renderItem}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      // Deterministic LTR underneath the mirror, on both platforms & locales.
      style={[{ direction: 'ltr' }, MIRROR]}
      getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
      initialScrollIndex={clampedInitial - 1}
      onMomentumScrollEnd={handleMomentumEnd}
      onScrollToIndexFailed={({ index }) => {
        // getItemLayout makes this near-impossible; recover without animation.
        setTimeout(() => listRef.current?.scrollToIndex({ index, animated: false }), 50);
      }}
      initialNumToRender={1}
      windowSize={3}
      maxToRenderPerBatch={2}
      removeClippedSubviews
    />
  );
});
