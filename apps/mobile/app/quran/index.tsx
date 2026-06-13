import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, TextInput, View } from 'react-native';
import { Stack as NavStack, useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Stack, Text } from '@tarjiha/ui';

import { QuranicText } from '@/components/adhkar/QuranicText';
import { HeaderIconButton } from '@/components/ui/HeaderIconButton';
import surahs from '@/data/surahs.json';
import { useQuranDownloads } from '@/hooks/use-quran-downloads';
import { useBookmarks, useLastRead } from '@/hooks/use-quran-position';
import {
  JUZ_PAGES,
  chaptersForPage,
  isChapterDownloaded,
  juzForPage,
  pageForSurah,
} from '@/lib/quran/content-store';
import { TOTAL_MUSHAF_PAGES } from '@/lib/quran/types';

type Surah = (typeof surahs)[number];
type Tab = 'surahs' | 'juz' | 'bookmarks';

export default function QuranHomeScreen() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('surahs');
  const [pageModalVisible, setPageModalVisible] = useState(false);
  const [pageInput, setPageInput] = useState('');
  const { lastRead } = useLastRead();
  const { bookmarks } = useBookmarks();
  // Subscribing re-renders the list rows (downloaded checkmarks) the moment
  // a chapter download completes — even while this screen sits under the
  // pushed reader.
  const { state: downloadState } = useQuranDownloads();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return surahs as Surah[];
    return (surahs as Surah[]).filter(
      (s) =>
        s.nameTransliteration.toLowerCase().includes(q) ||
        s.translatedName.toLowerCase().includes(q) ||
        s.nameArabic.includes(query.trim()) ||
        String(s.id) === q,
    );
  }, [query]);

  const openPage = (page: number) => {
    router.push({ pathname: '/quran/reader', params: { page: String(page) } });
  };

  const submitPageJump = () => {
    const page = Number(pageInput);
    if (Number.isInteger(page) && page >= 1 && page <= TOTAL_MUSHAF_PAGES) {
      setPageModalVisible(false);
      setPageInput('');
      openPage(page);
    }
  };

  const continueSurah = lastRead
    ? (surahs as Surah[]).find((s) => s.id === lastRead.surah)
    : null;

  const juzRows = useMemo(
    () =>
      JUZ_PAGES.map(({ juz, page }) => {
        const firstChapter = Math.min(...chaptersForPage(page));
        const surah = (surahs as Surah[]).find((s) => s.id === firstChapter);
        return { juz, page, surah };
      }),
    [],
  );

  const header = (
    <Box paddingX="lg" paddingY="md" gap="md">
      {lastRead && continueSurah ? (
        <Pressable
          onPress={() => openPage(lastRead.page)}
          accessibilityRole="button"
          accessibilityLabel={t('quran.continueReading')}
          style={({ pressed }) => ({
            backgroundColor: theme.colors.brandSoft,
            borderRadius: 16,
            padding: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              backgroundColor: theme.colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="auto-stories" size={24} color={theme.colors.brand} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="caption" color="brand" style={{ fontWeight: '700' }}>
              {t('quran.continueReading')}
            </Text>
            <Text variant="body" style={{ fontWeight: '600' }}>
              {continueSurah.nameTransliteration}
            </Text>
            <Text variant="caption" color="textMuted">
              {t('quran.position', { page: lastRead.page, juz: juzForPage(lastRead.page) })}
            </Text>
          </View>
          <QuranicText
            text={continueSurah.nameArabic}
            style={{ fontFamily: 'UthmanicHafs', fontSize: 24, color: theme.colors.text }}
          />
        </Pressable>
      ) : null}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          borderWidth: 1,
          borderColor: theme.colors.border,
          borderRadius: 12,
          paddingHorizontal: 12,
          backgroundColor: theme.colors.surface,
        }}
      >
        <MaterialIcons name="search" size={18} color={theme.colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('quran.searchPlaceholder')}
          placeholderTextColor={theme.colors.textMuted}
          style={{ flex: 1, paddingVertical: 10, color: theme.colors.text }}
        />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TabChip
          label={t('quran.tabs.surahs')}
          active={tab === 'surahs'}
          onPress={() => setTab('surahs')}
        />
        <TabChip label={t('quran.tabs.juz')} active={tab === 'juz'} onPress={() => setTab('juz')} />
        {bookmarks.length > 0 ? (
          <TabChip
            label={t('quran.tabs.bookmarks')}
            active={tab === 'bookmarks'}
            onPress={() => setTab('bookmarks')}
          />
        ) : null}
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => setPageModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel={t('quran.goToPage')}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <MaterialIcons name="tag" size={16} color={theme.colors.brand} />
          <Text variant="caption" color="brand" style={{ fontWeight: '700' }}>
            {t('quran.goToPage')}
          </Text>
        </Pressable>
      </View>
    </Box>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen
        options={{
          title: t('home.quickActions.quran'),
          headerShown: true,
          headerRight: () => (
            <HeaderIconButton
              icon="download"
              color={theme.colors.brand}
              onPress={() => router.push('/quran/downloads')}
              label={t('quran.downloads.title')}
            />
          ),
        }}
      />

      {tab === 'surahs' ? (
        <FlatList
          data={filtered}
          keyExtractor={(s) => String(s.id)}
          extraData={downloadState.completions}
          ListHeaderComponent={header}
          contentContainerStyle={{ paddingBottom: 32 }}
          ItemSeparatorComponent={() => (
            <View
              style={{ height: 1, backgroundColor: theme.colors.border, marginHorizontal: 16 }}
            />
          )}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => openPage(pageForSurah(item.id))}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 12,
                paddingHorizontal: 16,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  backgroundColor: theme.colors.brandSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text variant="caption" color="brand" style={{ fontWeight: '700' }}>
                  {item.id}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Stack gap="none">
                  <Text variant="body" style={{ fontWeight: '500' }}>
                    {item.nameTransliteration}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {item.translatedName} · {item.versesCount}{' '}
                    {t('quran.verses', { count: item.versesCount })}
                  </Text>
                </Stack>
              </View>
              {isChapterDownloaded(item.id) ? (
                <MaterialIcons name="check-circle" size={16} color={theme.colors.brand} />
              ) : null}
              <QuranicText
                text={item.nameArabic}
                style={{ fontFamily: 'UthmanicHafs', fontSize: 22, color: theme.colors.text }}
              />
            </Pressable>
          )}
        />
      ) : tab === 'bookmarks' ? (
        <FlatList
          data={[...bookmarks].sort((a, b) => a.page - b.page)}
          keyExtractor={(b) => b.key}
          ListHeaderComponent={header}
          contentContainerStyle={{ paddingBottom: 32 }}
          ItemSeparatorComponent={() => (
            <View
              style={{ height: 1, backgroundColor: theme.colors.border, marginHorizontal: 16 }}
            />
          )}
          renderItem={({ item }) => {
            const surahId = Number(item.key.split(':')[0]);
            const surah = (surahs as Surah[]).find((s) => s.id === surahId);
            return (
              <Pressable
                onPress={() => openPage(item.page)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <MaterialIcons name="bookmark" size={20} color={theme.colors.brand} />
                <View style={{ flex: 1 }}>
                  <Stack gap="none">
                    <Text variant="body" style={{ fontWeight: '500' }}>
                      {surah?.nameTransliteration} {item.key}
                    </Text>
                    <Text variant="caption" color="textMuted">
                      {t('quran.pageN', { page: item.page })}
                    </Text>
                  </Stack>
                </View>
                {surah ? (
                  <QuranicText
                    text={surah.nameArabic}
                    style={{ fontFamily: 'UthmanicHafs', fontSize: 20, color: theme.colors.text }}
                  />
                ) : null}
              </Pressable>
            );
          }}
        />
      ) : (
        <FlatList
          data={juzRows}
          keyExtractor={(j) => String(j.juz)}
          ListHeaderComponent={header}
          contentContainerStyle={{ paddingBottom: 32 }}
          ItemSeparatorComponent={() => (
            <View
              style={{ height: 1, backgroundColor: theme.colors.border, marginHorizontal: 16 }}
            />
          )}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => openPage(item.page)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 12,
                paddingHorizontal: 16,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  backgroundColor: theme.colors.brandSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text variant="caption" color="brand" style={{ fontWeight: '700' }}>
                  {item.juz}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Stack gap="none">
                  <Text variant="body" style={{ fontWeight: '500' }}>
                    {t('quran.juzN', { n: item.juz })}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {item.surah?.nameTransliteration} · {t('quran.pageN', { page: item.page })}
                  </Text>
                </Stack>
              </View>
              {item.surah ? (
                <QuranicText
                  text={item.surah.nameArabic}
                  style={{ fontFamily: 'UthmanicHafs', fontSize: 20, color: theme.colors.text }}
                />
              ) : null}
            </Pressable>
          )}
        />
      )}

      <Modal
        visible={pageModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPageModalVisible(false)}
      >
        <Pressable
          onPress={() => setPageModalVisible(false)}
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.4)',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <Pressable
            onPress={() => {}}
            style={{
              width: '100%',
              maxWidth: 320,
              backgroundColor: theme.colors.surface,
              borderRadius: 16,
              padding: 20,
              gap: 12,
            }}
          >
            <Text variant="headingSm">{t('quran.goToPage')}</Text>
            <TextInput
              value={pageInput}
              onChangeText={setPageInput}
              keyboardType="number-pad"
              autoFocus
              placeholder={`1–${TOTAL_MUSHAF_PAGES}`}
              placeholderTextColor={theme.colors.textMuted}
              onSubmitEditing={submitPageJump}
              style={{
                borderWidth: 1,
                borderColor: theme.colors.border,
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 10,
                color: theme.colors.text,
                fontSize: 18,
              }}
            />
            <Pressable
              onPress={submitPageJump}
              accessibilityRole="button"
              style={({ pressed }) => ({
                backgroundColor: theme.colors.brand,
                borderRadius: 10,
                paddingVertical: 12,
                alignItems: 'center',
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Text variant="body" style={{ color: theme.colors.textOnBrand, fontWeight: '700' }}>
                {t('quran.open')}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function TabChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { theme } = useUnistyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => ({
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 18,
        backgroundColor: active ? theme.colors.brand : theme.colors.surface,
        borderWidth: 1,
        borderColor: active ? theme.colors.brand : theme.colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text
        variant="caption"
        style={{ fontWeight: '700', color: active ? theme.colors.textOnBrand : theme.colors.text }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
