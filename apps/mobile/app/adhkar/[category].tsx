import { useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  GestureResponderEvent,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  PanResponder,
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
  const [scrollPos, setScrollPos] = useState(0);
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
    setScrollPos(i);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    setScrollPos(x / screenWidth);
  };

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / screenWidth);
    setPage(i);
    setScrollPos(i);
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

          <Pressable
            onPress={() => inc(item.id, item.count)}
            accessibilityRole="button"
            style={({ pressed }) => ({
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
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onMomentumEnd}
        getItemLayout={(_, i) => ({ length: screenWidth, offset: screenWidth * i, index: i })}
        initialNumToRender={2}
        windowSize={3}
      />

      <View
        style={{
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
        }}
      >
        <ProgressBar
          position={scrollPos}
          page={page}
          total={entries.length}
          onSeek={goTo}
          theme={theme}
        />
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingBottom: 12,
            paddingTop: 4,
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

          <Pressable
            onPress={() => {
              // TODO(audio): wire to expo-audio once a source is chosen
            }}
            disabled={!entries[page]?.audioUrl}
            accessibilityRole="button"
            accessibilityLabel="Play recitation"
            style={({ pressed }) => ({
              width: 56,
              height: 56,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 28,
              backgroundColor: theme.colors.brand,
              opacity: !entries[page]?.audioUrl ? 0.4 : pressed ? 0.7 : 1,
            })}
          >
            <MaterialIcons name="play-arrow" size={30} color={theme.colors.textOnBrand} />
          </Pressable>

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
    </View>
  );
}

interface ProgressBarProps {
  position: number;
  page: number;
  total: number;
  onSeek: (i: number) => void;
  theme: ReturnType<typeof useUnistyles>['theme'];
}

function ProgressBar({ position, page, total, onSeek, theme }: ProgressBarProps) {
  const [width, setWidth] = useState(0);
  const [thumbWidth, setThumbWidth] = useState(36);
  const widthRef = useRef(0);

  const seekFromX = (x: number) => {
    const w = widthRef.current;
    if (w <= 0 || total <= 1) return;
    const clamped = Math.max(0, Math.min(w, x));
    const ratio = clamped / w;
    const i = Math.round(ratio * (total - 1));
    onSeek(i);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e: GestureResponderEvent) =>
        seekFromX(e.nativeEvent.locationX),
      onPanResponderMove: (e: GestureResponderEvent) =>
        seekFromX(e.nativeEvent.locationX),
    }),
  ).current;

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    widthRef.current = w;
    setWidth(w);
  };

  const ratio = total <= 1 ? 1 : Math.max(0, Math.min(total - 1, position)) / (total - 1);
  const fillWidth = Math.max(0, Math.min(width, ratio * width));
  const containerHeight = 36;
  const trackTop = 16;
  const trackHeight = 4;
  const thumbHeight = 28;
  const sidePad = thumbWidth / 2 + 2;
  const label = `${page + 1}`;

  const thumbLeft = Math.max(
    0,
    Math.min(width - thumbWidth, fillWidth + sidePad - thumbWidth / 2),
  );

  return (
    <View
      onLayout={onLayout}
      {...panResponder.panHandlers}
      style={{
        height: containerHeight,
        paddingHorizontal: sidePad,
      }}
      accessibilityRole="adjustable"
      accessibilityLabel={`Dua ${page + 1} of ${total}`}
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: trackTop,
          height: trackHeight,
          backgroundColor: theme.colors.brandSoft,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            height: '100%',
            width: fillWidth + sidePad,
            backgroundColor: theme.colors.brand,
          }}
        />
      </View>
      <View
        pointerEvents="none"
        onLayout={(e) => setThumbWidth(e.nativeEvent.layout.width)}
        style={{
          position: 'absolute',
          left: thumbLeft,
          top: trackTop + trackHeight / 2 - thumbHeight / 2,
          minWidth: 38,
          height: thumbHeight,
          paddingHorizontal: 10,
          borderRadius: thumbHeight / 2,
          backgroundColor: theme.colors.brand,
          borderWidth: 2,
          borderColor: theme.colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          variant="caption"
          style={{
            color: theme.colors.textOnBrand,
            fontWeight: '700',
            fontSize: 13,
            lineHeight: 16,
          }}
        >
          {label}
        </Text>
      </View>
    </View>
  );
}
