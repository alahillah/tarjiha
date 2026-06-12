import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { Stack as NavStack, useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';

import { Text } from '@tarjiha/ui';

import { AudioBar } from '@/components/quran/AudioBar';
import { AyahActionSheet } from '@/components/quran/AyahActionSheet';
import { setHighlight } from '@/components/quran/highlight-store';
import { MushafPager, type MushafPagerHandle } from '@/components/quran/MushafPager';
import { ReaderChrome } from '@/components/quran/ReaderChrome';
import { readingPalette } from '@/components/quran/reading-theme';
import surahs from '@/data/surahs.json';
import { useQuranAudio } from '@/hooks/use-quran-audio';
import { useQuranManifest } from '@/hooks/use-quran-manifest';
import { useBookmarks, useLastRead } from '@/hooks/use-quran-position';
import { QuranSettingsProvider, useQuranSettings } from '@/hooks/use-quran-settings';
import {
  chaptersForPage,
  firstVerseOfPage,
  getPage,
  juzForPage,
  pageForAyah,
} from '@/lib/quran/content-store';
import { TOTAL_MUSHAF_PAGES } from '@/lib/quran/types';

export default function QuranReaderScreen() {
  return (
    <QuranSettingsProvider>
      <ReaderInner />
    </QuranSettingsProvider>
  );
}

function ReaderInner() {
  const { t } = useTranslation('mosque');
  const router = useRouter();
  const params = useLocalSearchParams<{ page?: string }>();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { theme } = useUnistyles();
  const { settings } = useQuranSettings();
  const { manifest } = useQuranManifest();
  const { setLastRead } = useLastRead();
  const { bookmarks, toggle, isBookmarked } = useBookmarks();

  useKeepAwake();

  const initialPage = clampPage(Number(params.page) || 1);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedAyah, setSelectedAyah] = useState<{ key: string; page: number } | null>(null);
  const [followLost, setFollowLost] = useState(false);

  const pagerRef = useRef<MushafPagerHandle>(null);
  const currentPageRef = useRef(initialPage);
  const currentFirstVerseRef = useRef<{ surah: number; ayah: number } | null>(null);
  const followRef = useRef(true);
  const expectedFollowPageRef = useRef<number | null>(null);

  const palette = readingPalette(settings.readingTheme, theme.name);

  const pageSurah = chaptersForPage(currentPage)[0] ?? 1;
  const surahMeta = surahs.find((s) => s.id === pageSurah);

  const handleAyahChange = useCallback((surah: number, ayah: number) => {
    void pageForAyah(surah, ayah).then((page) => {
      if (page == null) return;
      setHighlight({ page, ayahKey: `${surah}:${ayah}` });
      if (!followRef.current) return;
      if (page !== currentPageRef.current) {
        expectedFollowPageRef.current = page;
        pagerRef.current?.scrollToPage(page, true);
      }
    });
  }, []);

  const audio = useQuranAudio({
    manifest,
    reciter: settings.reciter,
    onAyahChange: handleAyahChange,
    metadata: {
      title: surahMeta
        ? `${surahMeta.nameTransliteration} · ${surahMeta.nameArabic}`
        : t('home.quickActions.quran'),
      artist: t(`quran.audio.${settings.reciter}`, { defaultValue: settings.reciter }),
      albumTitle: t('home.quickActions.quran'),
    },
  });
  const audioActive = audio.surah != null;

  const recordPosition = useCallback(
    (page: number) => {
      void getPage(page).then((data) => {
        if (data === 'missing') {
          const surah = chaptersForPage(page)[0] ?? 1;
          currentFirstVerseRef.current = { surah, ayah: 1 };
          setLastRead(page, surah, 1);
          return;
        }
        const first = firstVerseOfPage(data);
        currentFirstVerseRef.current = first;
        setLastRead(page, first.surah, first.ayah);
      });
    },
    [setLastRead],
  );

  // The opened page counts as reading it (resume must work after one open).
  useEffect(() => {
    recordPosition(initialPage);
    return () => {
      // Leaving the reader clears any audio highlight.
      setHighlight(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePageSettled = useCallback(
    (page: number) => {
      currentPageRef.current = page;
      setCurrentPage(page);
      recordPosition(page);
      if (expectedFollowPageRef.current === page) {
        // Programmatic follow scroll, not a user swipe.
        expectedFollowPageRef.current = null;
        return;
      }
      // A manual swipe while recitation plays pauses page-follow.
      if (followRef.current && audio.surah != null && audio.playing) {
        followRef.current = false;
        setFollowLost(true);
      }
    },
    [audio.playing, audio.surah, recordPosition],
  );

  const returnToPlayback = useCallback(() => {
    followRef.current = true;
    setFollowLost(false);
    if (audio.surah != null && audio.currentAyah != null) {
      handleAyahChange(audio.surah, audio.currentAyah);
    }
  }, [audio.currentAyah, audio.surah, handleAyahChange]);

  // Stopping audio restores follow for the next playback and clears state.
  useEffect(() => {
    if (!audioActive) {
      followRef.current = true;
      setFollowLost(false);
    }
  }, [audioActive]);

  const handleWordPress = useCallback((ayahKey: string, page: number) => {
    setHighlight({ page, ayahKey });
    setSelectedAyah({ key: ayahKey, page });
  }, []);

  const handleSheetClose = useCallback(() => {
    setSelectedAyah(null);
    // Keep the highlight only if recitation is driving it.
    if (audio.surah == null) setHighlight(null);
  }, [audio.surah]);

  const handleCenterTap = useCallback(() => {
    setChromeVisible((v) => !v);
  }, []);

  const handlePlayFromHere = useCallback(
    (surah: number, ayah: number) => {
      followRef.current = true;
      setFollowLost(false);
      audio.playSurah(surah, ayah);
    },
    [audio],
  );

  const pageBookmark = bookmarks.find((b) => b.page === currentPage);

  const toggleBookmark = useCallback(() => {
    if (pageBookmark) {
      toggle(pageBookmark.key, currentPage);
      return;
    }
    const first = currentFirstVerseRef.current;
    const key = first ? `${first.surah}:${first.ayah}` : `${pageSurah}:1`;
    toggle(key, currentPage);
  }, [currentPage, pageBookmark, pageSurah, toggle]);

  return (
    <View style={{ flex: 1, backgroundColor: palette.page }}>
      <NavStack.Screen options={{ headerShown: false }} />
      <StatusBar style={palette.dark ? 'light' : 'dark'} hidden={!chromeVisible} />

      <View
        style={{
          flex: 1,
          paddingTop: insets.top,
          paddingBottom: Math.max(insets.bottom, 8),
        }}
      >
        <MushafPager
          ref={pagerRef}
          initialPage={initialPage}
          width={width}
          height={height - insets.top - Math.max(insets.bottom, 8)}
          palette={palette}
          fontScale={settings.fontScale}
          manifest={manifest}
          onPageSettled={handlePageSettled}
          onWordPress={handleWordPress}
          onCenterTap={handleCenterTap}
        />
      </View>

      {followLost && audioActive ? (
        <Pressable
          onPress={returnToPlayback}
          accessibilityRole="button"
          style={({ pressed }) => ({
            position: 'absolute',
            bottom: insets.bottom + 76,
            alignSelf: 'center',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            backgroundColor: palette.marker,
            borderRadius: 20,
            paddingHorizontal: 14,
            paddingVertical: 9,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <MaterialIcons name="my-location" size={16} color={palette.page} />
          <Text variant="caption" style={{ color: palette.page, fontWeight: '700' }}>
            {t('quran.audio.returnToPlayback')}
          </Text>
        </Pressable>
      ) : null}

      <ReaderChrome
        visible={chromeVisible}
        palette={palette}
        title={surahMeta?.nameTransliteration ?? ''}
        subtitle={t('quran.position', { page: currentPage, juz: juzForPage(currentPage) })}
        bookmarked={!!pageBookmark}
        onBack={() => router.back()}
        onToggleBookmark={toggleBookmark}
        insets={insets}
        settingsOpen={settingsOpen}
        onSettingsOpenChange={setSettingsOpen}
      >
        <AudioBar
          audio={audio}
          palette={palette}
          pageSurah={pageSurah}
          reciter={settings.reciter}
        />
      </ReaderChrome>

      <AyahActionSheet
        ayahKey={selectedAyah?.key ?? null}
        visible={selectedAyah != null}
        onClose={handleSheetClose}
        palette={palette}
        manifest={manifest}
        insets={insets}
        bookmarked={selectedAyah ? isBookmarked(selectedAyah.key) : false}
        onToggleBookmark={() => {
          if (selectedAyah) toggle(selectedAyah.key, selectedAyah.page);
        }}
        onPlayFromHere={handlePlayFromHere}
      />
    </View>
  );
}

function clampPage(page: number): number {
  if (!Number.isFinite(page)) return 1;
  return Math.min(TOTAL_MUSHAF_PAGES, Math.max(1, Math.round(page)));
}
