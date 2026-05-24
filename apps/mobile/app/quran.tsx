import { useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, TextInput, View } from 'react-native';
import { Stack as NavStack } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Stack, Text } from '@tarjiha/ui';

import { QuranicText } from '@/components/adhkar/QuranicText';
import surahs from '@/data/surahs.json';

type Surah = (typeof surahs)[number];

export default function QuranScreen() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const [query, setQuery] = useState('');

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

  const openSurah = (id: number) => {
    void Linking.openURL(`https://quran.com/${id}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('home.quickActions.quran'), headerShown: true }} />
      <Box paddingX="xl" paddingY="md" gap="md">
        <Text variant="bodyMuted">{t('quran.intro')}</Text>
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
      </Box>
      <FlatList
        data={filtered}
        keyExtractor={(s) => String(s.id)}
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32 }}
        ItemSeparatorComponent={() => (
          <View style={{ height: 1, backgroundColor: theme.colors.border }} />
        )}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => openSurah(item.id)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 12,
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
            <QuranicText
              text={item.nameArabic}
              style={{ fontFamily: 'UthmanicHafs', fontSize: 22, color: theme.colors.text }}
            />
          </Pressable>
        )}
      />
    </View>
  );
}
