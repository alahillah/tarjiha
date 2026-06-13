import { Pressable, Text as RNText, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { Text } from '@tarjiha/ui';

import { toArabicIndicDigits } from '@/components/quran/format';
import type { ReadingPalette } from '@/components/quran/reading-theme';
import surahs from '@/data/surahs.json';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { useQuranDownloads } from '@/hooks/use-quran-downloads';
import { chaptersForPage } from '@/lib/quran/content-store';
import { enqueue } from '@/lib/quran/download-manager';
import type { QuranManifest } from '@/lib/quran/types';

/**
 * Rendered in place of a mushaf page whose surah isn't downloaded yet:
 * names the owning surah, shows the bundle size, one-tap download.
 */
export function PageDownloadPrompt({
  page,
  width,
  height,
  palette,
  manifest,
}: {
  page: number;
  width: number;
  height: number;
  palette: ReadingPalette;
  manifest: QuranManifest | null;
}) {
  const { t } = useTranslation('mosque');
  const { isOnline } = useNetworkStatus();
  const { statusOf, state } = useQuranDownloads();

  const chapterId = chaptersForPage(page)[0];
  const surah = surahs.find((s) => s.id === chapterId);
  const manifestChapter = manifest?.chapters.find((c) => c.id === chapterId);
  const status = chapterId ? statusOf({ kind: 'chapter', id: chapterId }) : 'none';
  const busy = status === 'downloading' || status === 'queued';
  const canDownload = !!manifest && !!manifestChapter && isOnline && !busy;

  const sizeKb = manifestChapter ? Math.max(1, Math.round(manifestChapter.bytes / 1024)) : null;

  return (
    <View
      style={{
        width,
        height,
        backgroundColor: palette.page,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
        gap: 12,
      }}
    >
      <MaterialIcons name="cloud-download" size={40} color={palette.muted} />
      {surah ? (
        // RNText: ui Text variants pin Latin lineHeights that clip the tall
        // KFGQPC ascenders; the font's own metrics size the box correctly.
        <RNText
          style={{
            fontFamily: 'UthmanicHafs',
            fontSize: 28,
            color: palette.ink,
            textAlign: 'center',
          }}
        >
          {surah.nameArabic}
        </RNText>
      ) : null}
      <Text variant="body" style={{ color: palette.ink, textAlign: 'center', fontWeight: '600' }}>
        {t('quran.reader.notDownloadedTitle', { surah: surah?.nameTransliteration ?? '' })}
      </Text>
      <Text variant="caption" style={{ color: palette.muted, textAlign: 'center' }}>
        {sizeKb
          ? t('quran.reader.notDownloadedBody', { size: sizeKb })
          : t('quran.downloads.requiresConnection')}
      </Text>

      {busy ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <MaterialIcons name="hourglass-top" size={16} color={palette.marker} />
          <Text variant="caption" style={{ color: palette.marker, fontWeight: '700' }}>
            {t('quran.downloads.downloading')}
          </Text>
        </View>
      ) : (
        <Pressable
          disabled={!canDownload}
          onPress={() => chapterId && enqueue({ kind: 'chapter', id: chapterId })}
          accessibilityRole="button"
          style={({ pressed }) => ({
            backgroundColor: canDownload ? palette.marker : palette.line,
            borderRadius: 22,
            paddingHorizontal: 22,
            paddingVertical: 11,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Text variant="body" style={{ color: palette.page, fontWeight: '700' }}>
            {isOnline
              ? t('quran.reader.downloadSurah')
              : t('quran.downloads.requiresConnection')}
          </Text>
        </Pressable>
      )}

      {status === 'error' && chapterId && state.errors[`chapter:${chapterId}`] ? (
        <Text variant="caption" style={{ color: palette.muted }}>
          {t('quran.downloads.failedRetry')}
        </Text>
      ) : null}

      <RNText style={{ fontFamily: 'UthmanicHafs', fontSize: 13, color: palette.muted }}>
        {toArabicIndicDigits(page)}
      </RNText>
    </View>
  );
}
