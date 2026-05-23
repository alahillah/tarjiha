import { useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { Stack as NavStack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Box, Card, Stack, Text } from '@tarjiha/ui';

import adhkar from '@/data/adhkar.json';

interface Entry {
  id: string;
  arabic: string;
  transliteration?: string;
  translation?: string;
  reference: string;
  count: number;
  audioUrl?: string;
}

const VALID_KEYS = new Set([
  'morning',
  'evening',
  'afterSalah',
  'sleep',
  'waking',
  'wudu',
  'mosque',
  'food',
  'bathroom',
  'travel',
  'distress',
  'forgiveness',
  'common',
]);

export default function AdhkarCategoryScreen() {
  const { category } = useLocalSearchParams<{ category: string }>();
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();

  const key = VALID_KEYS.has(category as string) ? (category as string) : 'morning';
  const entries = useMemo(
    () => ((adhkar as Record<string, Entry[]>)[key] ?? []) as Entry[],
    [key],
  );

  const screenWidth = Dimensions.get('window').width;
  const listRef = useRef<FlatList<Entry>>(null);
  const [page, setPage] = useState(0);
  const [tally, setTally] = useState<Record<string, number>>({});

  const inc = (id: string, max: number) => {
    setTally((prev) => {
      const cur = prev[id] ?? 0;
      return { ...prev, [id]: cur >= max ? 0 : cur + 1 };
    });
  };

  const goTo = (i: number) => {
    if (i < 0 || i >= entries.length) return;
    listRef.current?.scrollToIndex({ index: i, animated: true });
    setPage(i);
  };

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / screenWidth);
    setPage(i);
  };

  const renderItem = ({ item }: { item: Entry }) => {
    const count = tally[item.id] ?? 0;
    const done = count >= item.count;
    return (
      <ScrollView
        style={{ width: screenWidth, backgroundColor: theme.colors.background }}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <Box paddingX="xl" paddingY="lg" gap="md">
          <Card>
            <Stack gap="md">
              <Text
                variant="body"
                style={{
                  fontSize: 26,
                  lineHeight: 46,
                  textAlign: 'right',
                  writingDirection: 'rtl',
                  fontWeight: '500',
                }}
              >
                {item.arabic}
              </Text>
              {item.transliteration ? (
                <Text
                  variant="caption"
                  color="textMuted"
                  style={{ fontStyle: 'italic', fontSize: 14, lineHeight: 22 }}
                >
                  {item.transliteration}
                </Text>
              ) : null}
              {item.translation ? (
                <Text variant="body" style={{ lineHeight: 22 }}>
                  {item.translation}
                </Text>
              ) : null}
              <View
                style={{
                  paddingTop: 12,
                  borderTopWidth: 1,
                  borderTopColor: theme.colors.border,
                }}
              >
                <Text variant="caption" style={{ color: theme.colors.brand }}>
                  {t('adhkar.reference')}: {item.reference}
                </Text>
              </View>
            </Stack>
          </Card>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Pressable
              onPress={() => inc(item.id, item.count)}
              accessibilityRole="button"
              style={({ pressed }) => ({
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                backgroundColor: done ? theme.colors.brand : theme.colors.brandSoft,
                paddingVertical: 14,
                borderRadius: 12,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              {done ? (
                <MaterialIcons name="check" size={20} color={theme.colors.textOnBrand} />
              ) : (
                <MaterialIcons name="add" size={20} color={theme.colors.brand} />
              )}
              <Text
                variant="body"
                style={{
                  color: done ? theme.colors.textOnBrand : theme.colors.brand,
                  fontWeight: '600',
                }}
              >
                {count} / {item.count}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                // TODO(audio): wire to expo-audio once a source is chosen
              }}
              disabled={!item.audioUrl}
              accessibilityRole="button"
              accessibilityLabel="Play recitation"
              style={({ pressed }) => ({
                width: 56,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.colors.surface,
                borderWidth: 1,
                borderColor: theme.colors.border,
                borderRadius: 12,
                opacity: !item.audioUrl ? 0.4 : pressed ? 0.7 : 1,
              })}
            >
              <MaterialIcons
                name="play-arrow"
                size={26}
                color={theme.colors.brand}
              />
            </Pressable>
          </View>
        </Box>
      </ScrollView>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t(`adhkar.tabs.${key}`), headerShown: true }} />

      <FlatList
        ref={listRef}
        data={entries}
        keyExtractor={(e) => e.id}
        renderItem={renderItem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumEnd}
        getItemLayout={(_, i) => ({ length: screenWidth, offset: screenWidth * i, index: i })}
        initialNumToRender={2}
        windowSize={3}
      />

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
          gap: 12,
        }}
      >
        <Pressable
          onPress={() => goTo(page - 1)}
          disabled={page === 0}
          accessibilityRole="button"
          accessibilityLabel="Previous"
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 22,
            backgroundColor: theme.colors.brandSoft,
            opacity: page === 0 ? 0.3 : pressed ? 0.7 : 1,
          })}
        >
          <MaterialIcons name="chevron-left" size={26} color={theme.colors.brand} />
        </Pressable>

        <Text variant="caption" color="textMuted">
          {page + 1} / {entries.length}
        </Text>

        <Pressable
          onPress={() => goTo(page + 1)}
          disabled={page >= entries.length - 1}
          accessibilityRole="button"
          accessibilityLabel="Next"
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 22,
            backgroundColor: theme.colors.brandSoft,
            opacity: page >= entries.length - 1 ? 0.3 : pressed ? 0.7 : 1,
          })}
        >
          <MaterialIcons name="chevron-right" size={26} color={theme.colors.brand} />
        </Pressable>
      </View>
    </View>
  );
}
