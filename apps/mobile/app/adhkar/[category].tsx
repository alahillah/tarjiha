import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  GestureResponderEvent,
  LayoutChangeEvent,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  PanResponder,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { Stack as NavStack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Box, Text } from '@tarjiha/ui';

import { CountRing } from '@/components/adhkar/CountRing';
import { QuranicText } from '@/components/adhkar/QuranicText';
import adhkar from '@/data/adhkar.json';
import { useAdhkarAudio } from '@/hooks/use-adhkar-audio';

interface Entry {
  id: string;
  arabic: string;
  transliteration?: string;
  translation?: string;
  reference: string;
  benefit?: string;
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
  const progress = useSharedValue(0);
  const [tally, setTally] = useState<Record<string, number>>({});
  const [showTranslit, setShowTranslit] = useState(false);
  const [showTranslation, setShowTranslation] = useState(true);
  const [referenceModal, setReferenceModal] = useState<{ reference: string; benefit?: string } | null>(null);

  const goTo = useCallback(
    (i: number) => {
      if (i < 0 || i >= entries.length) return;
      listRef.current?.scrollToIndex({ index: i, animated: true });
      setPage(i);
      progress.value = i;
    },
    [entries.length, progress],
  );

  const inc = useCallback(
    (id: string, max: number, currentIndex: number) => {
      setTally((prev) => {
        const cur = prev[id] ?? 0;
        if (cur >= max) {
          // already complete — tapping resets
          Haptics.selectionAsync();
          return { ...prev, [id]: 0 };
        }
        const next = cur + 1;
        if (next >= max) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          if (currentIndex < entries.length - 1) {
            setTimeout(() => goTo(currentIndex + 1), 650);
          }
        } else {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        return { ...prev, [id]: next };
      });
    },
    [entries.length, goTo],
  );

  const showReference = (ref: string, benefit?: string) => {
    setReferenceModal({ reference: ref, benefit });
  };

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (e) => {
      progress.value = e.contentOffset.x / screenWidth;
    },
  });

  const currentEntry = entries[page];
  // Loop the audio as many times as the entry's recommended count (e.g. Astaghfirullah 100×,
  // Three Quls 3×). Each loop plays through the source file once. The user can pause anytime.
  const audioLoops = currentEntry?.count ?? 1;
  const audio = useAdhkarAudio(currentEntry?.id, {
    loops: audioLoops,
    onComplete: () => {
      if (page < entries.length - 1) {
        goTo(page + 1);
      }
    },
  });

  useEffect(() => {
    // Stop audio when the screen unmounts (leaving the category).
    // We intentionally do NOT stop on page change — auto-advance and manual
    // swipes will load a fresh source via the hook, and stopping here would
    // kill background playback before the new track starts.
    return () => {
      audio.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / screenWidth);
    setPage(i);
  };

  const renderItem = ({ item, index }: { item: Entry; index: number }) => {
    const count = tally[item.id] ?? 0;
    const done = count >= item.count;
    return (
      <ScrollView
        style={{ width: screenWidth, backgroundColor: theme.colors.background }}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          onPress={() => inc(item.id, item.count, index)}
          accessibilityRole="button"
          accessibilityLabel={`Tap to count. ${count} of ${item.count}.`}
          style={{ flex: 1 }}
        >
          <Box paddingX="xl" paddingY="lg" gap="lg">
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <CountRing
                count={count}
                total={item.count}
                color={theme.colors.brand}
                trackColor={theme.colors.brandSoft}
                doneColor={theme.colors.brand}
                textColor={theme.colors.text}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Chip
                  active={showTranslit}
                  label="Aa"
                  onPress={() => setShowTranslit((v) => !v)}
                  theme={theme}
                  accessibilityLabel="Toggle transliteration"
                />
                <Chip
                  active={showTranslation}
                  icon="translate"
                  onPress={() => setShowTranslation((v) => !v)}
                  theme={theme}
                  accessibilityLabel="Toggle translation"
                />
                <Chip
                  icon="info-outline"
                  onPress={() => showReference(item.reference, item.benefit)}
                  theme={theme}
                  accessibilityLabel="Show reference"
                />
              </View>
            </View>

            <QuranicText
              text={item.arabic}
              style={{
                fontFamily: 'UthmanicHafs',
                fontSize: 30,
                lineHeight: 60,
                textAlign: 'right',
                writingDirection: 'rtl',
                color: theme.colors.text,
              }}
            />

            {showTranslit && item.transliteration ? (
              <Text
                variant="caption"
                color="textMuted"
                style={{ fontStyle: 'italic', fontSize: 14, lineHeight: 22 }}
              >
                {item.transliteration}
              </Text>
            ) : null}

            {showTranslation && item.translation ? (
              <Text variant="body" style={{ lineHeight: 24, fontSize: 15 }}>
                {item.translation}
              </Text>
            ) : null}

            {done ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingTop: 8,
                }}
              >
                <MaterialIcons name="check-circle" size={18} color={theme.colors.brand} />
                <Text
                  variant="caption"
                  style={{ color: theme.colors.brand, fontWeight: '600' }}
                >
                  {t('adhkar.completed', { defaultValue: 'Completed' })}
                </Text>
              </View>
            ) : (
              <Text
                variant="caption"
                color="textMuted"
                style={{ textAlign: 'center', paddingTop: 8, opacity: 0.6 }}
              >
                {t('adhkar.tapToCount', { defaultValue: 'Tap anywhere to count' })}
              </Text>
            )}
          </Box>
        </Pressable>
      </ScrollView>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t(`adhkar.tabs.${key}`), headerShown: true }} />

      <Animated.FlatList
        ref={listRef as never}
        data={entries}
        keyExtractor={(e: Entry) => e.id}
        renderItem={renderItem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onMomentumEnd}
        getItemLayout={(_: unknown, i: number) => ({
          length: screenWidth,
          offset: screenWidth * i,
          index: i,
        })}
        initialNumToRender={2}
        windowSize={3}
      />

      <View
        style={{
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
          overflow: 'visible',
        }}
      >
        <ProgressBar
          progress={progress}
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

          <View style={{ alignItems: 'center', justifyContent: 'center' }}>
            <Pressable
              onPress={() => {
                if (!audio.hasAudio || audio.loading) return;
                Haptics.selectionAsync();
                audio.toggle();
              }}
              disabled={!audio.hasAudio || audio.loading}
              accessibilityRole="button"
              accessibilityLabel={audio.playing ? 'Pause recitation' : 'Play recitation'}
              style={({ pressed }) => ({
                width: 56,
                height: 56,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 28,
                backgroundColor: theme.colors.brand,
                opacity: !audio.hasAudio ? 0.4 : pressed ? 0.7 : 1,
              })}
            >
              {audio.loading ? (
                <ActivityIndicator size="small" color={theme.colors.textOnBrand} />
              ) : (
                <MaterialIcons
                  name={audio.playing ? 'pause' : 'play-arrow'}
                  size={30}
                  color={theme.colors.textOnBrand}
                />
              )}
            </Pressable>
            {audio.hasAudio && audio.totalLoops > 1 ? (
              <Text
                variant="caption"
                color="textMuted"
                style={{ fontSize: 11, marginTop: 2, opacity: 0.7 }}
              >
                {audio.currentLoop}/{audio.totalLoops}
              </Text>
            ) : null}
          </View>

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

      <Modal
        visible={referenceModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setReferenceModal(null)}
      >
        <Pressable
          onPress={() => setReferenceModal(null)}
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.4)',
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 32,
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              backgroundColor: theme.colors.surface,
              borderRadius: 14,
              padding: 18,
              gap: 10,
              maxWidth: 340,
              width: '100%',
              shadowColor: '#000',
              shadowOpacity: 0.15,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 4 },
              elevation: 6,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text variant="headingSm">{t('adhkar.reference')}</Text>
              <Pressable
                onPress={() => setReferenceModal(null)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('common:close', { defaultValue: 'Close' })}
              >
                <MaterialIcons name="close" size={18} color={theme.colors.textMuted} />
              </Pressable>
            </View>
            <Text variant="caption" color="textMuted" style={{ lineHeight: 20 }}>
              {referenceModal?.reference ?? ''}
            </Text>
            {referenceModal?.benefit ? (
              <>
                <View
                  style={{
                    height: 1,
                    backgroundColor: theme.colors.border,
                    marginVertical: 4,
                    opacity: 0.6,
                  }}
                />
                <Text variant="caption" color="textMuted" style={{ fontWeight: '600' }}>
                  {t('adhkar.virtue', { defaultValue: 'Virtue' })}
                </Text>
                <Text variant="body" style={{ lineHeight: 21 }}>
                  {referenceModal.benefit}
                </Text>
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

interface ProgressBarProps {
  progress: SharedValue<number>;
  page: number;
  total: number;
  onSeek: (i: number) => void;
  theme: ReturnType<typeof useUnistyles>['theme'];
}

function ProgressBar({ progress, page, total, onSeek, theme }: ProgressBarProps) {
  const [width, setWidth] = useState(0);
  const [thumbWidth, setThumbWidth] = useState(38);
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

  const containerHeight = 32;
  const trackTop = -2;
  const trackHeight = 4;
  const thumbHeight = 26;
  const sidePad = thumbWidth / 2 + 2;
  const denom = Math.max(1, total - 1);
  const label = `${page + 1}`;

  const fillStyle = useAnimatedStyle(() => {
    const r = Math.max(0, Math.min(denom, progress.value)) / denom;
    return { width: r * width + sidePad };
  }, [width, sidePad, denom]);

  const thumbStyle = useAnimatedStyle(() => {
    const r = Math.max(0, Math.min(denom, progress.value)) / denom;
    const raw = r * width + sidePad - thumbWidth / 2;
    const left = Math.max(0, Math.min(width - thumbWidth, raw));
    return { transform: [{ translateX: left }] };
  }, [width, sidePad, thumbWidth, denom]);

  return (
    <View
      onLayout={onLayout}
      {...panResponder.panHandlers}
      style={{
        height: containerHeight,
        paddingHorizontal: sidePad,
        overflow: 'visible',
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
        <Animated.View
          style={[
            {
              height: '100%',
              backgroundColor: theme.colors.brand,
            },
            fillStyle,
          ]}
        />
      </View>
      <Animated.View
        pointerEvents="none"
        onLayout={(e) => setThumbWidth(e.nativeEvent.layout.width)}
        style={[
          {
            position: 'absolute',
            left: 0,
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
          },
          thumbStyle,
        ]}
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
      </Animated.View>
    </View>
  );
}

interface ChipProps {
  active?: boolean;
  label?: string;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  onPress: () => void;
  theme: ReturnType<typeof useUnistyles>['theme'];
  accessibilityLabel?: string;
}

function Chip({ active = false, label, icon, onPress, theme, accessibilityLabel }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active }}
      hitSlop={6}
      style={({ pressed }) => ({
        minWidth: 36,
        height: 36,
        paddingHorizontal: 10,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: active ? theme.colors.brand : theme.colors.brandSoft,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {icon ? (
        <MaterialIcons
          name={icon}
          size={18}
          color={active ? theme.colors.textOnBrand : theme.colors.brand}
        />
      ) : (
        <Text
          variant="caption"
          style={{
            color: active ? theme.colors.textOnBrand : theme.colors.brand,
            fontWeight: '700',
            fontSize: 13,
          }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
