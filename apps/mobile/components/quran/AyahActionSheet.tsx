import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { Text } from '@tarjiha/ui';

import type { ReadingPalette } from '@/components/quran/reading-theme';
import surahs from '@/data/surahs.json';
import { useNetworkStatus } from '@/hooks/use-network-status';
import {
  isTranslationDownloaded,
  loadChapter,
  loadTranslation,
} from '@/lib/quran/content-store';
import { enqueue } from '@/lib/quran/download-manager';
import type { QuranManifest } from '@/lib/quran/types';
import { ayahOfKey, surahOfKey } from '@/lib/quran/types';

/**
 * Bottom sheet shown when a word is tapped: the full ayah, its downloaded
 * translations, and actions (play from here, bookmark, copy, share).
 * This sheet IS the v1 translation reading experience.
 */
export function AyahActionSheet({
  ayahKey,
  visible,
  onClose,
  palette,
  manifest,
  insets,
  bookmarked,
  onToggleBookmark,
  onPlayFromHere,
}: {
  ayahKey: string | null;
  visible: boolean;
  onClose: () => void;
  palette: ReadingPalette;
  manifest: QuranManifest | null;
  insets: EdgeInsets;
  bookmarked: boolean;
  onToggleBookmark: () => void;
  onPlayFromHere: (surah: number, ayah: number) => void;
}) {
  const { t } = useTranslation('mosque');
  const { isOnline } = useNetworkStatus();
  const [arabicText, setArabicText] = useState('');
  const [translations, setTranslations] = useState<
    { key: string; name: string; direction: 'ltr' | 'rtl'; text: string }[]
  >([]);
  const [copied, setCopied] = useState(false);

  const surah = ayahKey ? surahOfKey(ayahKey) : null;
  const ayah = ayahKey ? ayahOfKey(ayahKey) : null;
  const surahMeta = surah != null ? surahs.find((s) => s.id === surah) : null;

  useEffect(() => {
    if (!ayahKey || !visible) return;
    let cancelled = false;
    setCopied(false);
    (async () => {
      const chapter = await loadChapter(surahOfKey(ayahKey));
      if (cancelled) return;
      if (chapter) {
        const words: string[] = [];
        for (const page of chapter.pages) {
          for (const line of page.lines) {
            if (line.t !== 'ayah') continue;
            for (const word of line.w) {
              if (word.k === ayahKey && !word.m) words.push(word.x);
            }
          }
        }
        setArabicText(words.join(' '));
      } else {
        setArabicText('');
      }

      const keys = manifest?.translations.map((tr) => ({
        key: tr.key,
        name: tr.name,
        direction: tr.direction,
      })) ?? [
        { key: 'en.sahih', name: 'Saheeh International', direction: 'ltr' as const },
        { key: 'ur.jalandhari', name: 'فتح محمد جالندھری', direction: 'rtl' as const },
      ];
      const loaded: { key: string; name: string; direction: 'ltr' | 'rtl'; text: string }[] = [];
      for (const meta of keys) {
        const bundle = await loadTranslation(meta.key);
        const text = bundle?.verses[ayahKey];
        if (text) loaded.push({ ...meta, text });
      }
      if (!cancelled) setTranslations(loaded);
    })();
    return () => {
      cancelled = true;
    };
  }, [ayahKey, visible, manifest]);

  if (!ayahKey || surah == null || ayah == null) return null;

  const reference = `${surahMeta?.nameTransliteration ?? ''} ${surah}:${ayah}`;
  const shareText = `${arabicText}\n\n${translations.map((tr) => tr.text).join('\n\n')}\n\n— ${reference}`;

  const copy = async () => {
    await Clipboard.setStringAsync(shareText);
    setCopied(true);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const share = () => {
    void Share.share({ message: shareText });
  };

  const missingTranslations =
    translations.length === 0 &&
    !!manifest &&
    manifest.translations.some((tr) => !isTranslationDownloaded(tr.key));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={onClose} />
      <View
        style={{
          backgroundColor: palette.page,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          maxHeight: '70%',
          paddingBottom: insets.bottom,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 8,
          }}
        >
          <Text variant="headingSm" style={{ color: palette.ink }}>
            {reference}
          </Text>
          <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
            <MaterialIcons name="close" size={22} color={palette.muted} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16, gap: 14 }}>
          {arabicText ? (
            <Text
              style={{
                fontFamily: 'UthmanicHafs',
                fontSize: 24,
                lineHeight: 44,
                color: palette.ink,
                writingDirection: 'rtl',
                textAlign: 'right',
              }}
            >
              {arabicText}
            </Text>
          ) : null}

          {translations.map((tr) => (
            <View key={tr.key} style={{ gap: 4 }}>
              <Text variant="caption" style={{ color: palette.muted, fontWeight: '700' }}>
                {tr.name}
              </Text>
              <Text
                variant="body"
                style={{
                  color: palette.ink,
                  writingDirection: tr.direction,
                  textAlign: tr.direction === 'rtl' ? 'right' : 'left',
                  lineHeight: 24,
                }}
              >
                {tr.text}
              </Text>
            </View>
          ))}

          {missingTranslations ? (
            <Pressable
              disabled={!isOnline}
              onPress={() => {
                if (!manifest) return;
                for (const tr of manifest.translations) {
                  if (!isTranslationDownloaded(tr.key)) {
                    enqueue({ kind: 'translation', key: tr.key });
                  }
                }
              }}
              accessibilityRole="button"
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <MaterialIcons
                name="translate"
                size={18}
                color={isOnline ? palette.marker : palette.muted}
              />
              <Text
                variant="caption"
                style={{ color: isOnline ? palette.marker : palette.muted, fontWeight: '700' }}
              >
                {isOnline
                  ? t('quran.ayah.downloadTranslation')
                  : t('quran.downloads.requiresConnection')}
              </Text>
            </Pressable>
          ) : null}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
            <SheetAction
              icon="play-arrow"
              label={t('quran.ayah.play')}
              palette={palette}
              onPress={() => {
                onPlayFromHere(surah, ayah);
                onClose();
              }}
            />
            <SheetAction
              icon={bookmarked ? 'bookmark' : 'bookmark-border'}
              label={bookmarked ? t('quran.ayah.removeBookmark') : t('quran.ayah.bookmark')}
              palette={palette}
              onPress={() => {
                onToggleBookmark();
                void Haptics.selectionAsync();
              }}
            />
            <SheetAction
              icon={copied ? 'check' : 'content-copy'}
              label={copied ? t('quran.ayah.copied') : t('quran.ayah.copy')}
              palette={palette}
              onPress={() => void copy()}
            />
            <SheetAction
              icon="ios-share"
              label={t('quran.ayah.share')}
              palette={palette}
              onPress={share}
            />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function SheetAction({
  icon,
  label,
  palette,
  onPress,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  palette: ReadingPalette;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 18,
        borderWidth: 1.5,
        borderColor: palette.line,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <MaterialIcons name={icon} size={17} color={palette.marker} />
      <Text variant="caption" style={{ color: palette.ink, fontWeight: '700' }}>
        {label}
      </Text>
    </Pressable>
  );
}
