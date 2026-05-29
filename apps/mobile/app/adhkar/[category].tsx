import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  GestureResponderEvent,
  I18nManager,
  LayoutChangeEvent,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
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
import { useAdhkarProgress } from '@/hooks/use-adhkar-progress';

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
  const isRTL = I18nManager.isRTL;

  const key = VALID_KEYS.has(category as string) ? (category as string) : 'morning';
  const entries = useMemo(
    () => ((adhkar as Record<string, Entry[]>)[key] ?? []) as Entry[],
    [key],
  );

  const screenWidth = Dimensions.get('window').width;
  const listRef = useRef<FlatList<Entry>>(null);
  const [page, setPage] = useState(0);
  const [showTranslit, setShowTranslit] = useState(false);
  const [showTranslation, setShowTranslation] = useState(true);
  const [referenceModal, setReferenceModal] = useState<{ reference: string; benefit?: string } | null>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { tally, streak, completedToday, increment, resetEntry } = useAdhkarProgress(key, entries);

  const goTo = useCallback(
    (i: number) => {
      if (i < 0 || i >= entries.length) return;
      listRef.current?.scrollToIndex({ index: i, animated: true });
      setPage(i);
    },
    [entries.length],
  );

  const clearAdvance = useCallback(() => {
    if (advanceTimer.current) {
      clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
  }, []);

  const inc = useCallback(
    (id: string, max: number, currentIndex: number) => {
      const r = increment(id, max);
      if (r.reset) {
        Haptics.selectionAsync();
        return;
      }
      if (r.justCompletedEntry) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        if (currentIndex < entries.length - 1) {
          clearAdvance();
          advanceTimer.current = setTimeout(() => {
            advanceTimer.current = null;
            goTo(currentIndex + 1);
          }, 650);
        }
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    },
    [increment, entries.length, goTo, clearAdvance],
  );

  const showReference = (ref: string, benefit?: string) => {
    setReferenceModal({ reference: ref, benefit });
  };

  const currentEntry = entries[page];
  const lockScreenMetadata = useMemo(() => {
    if (!currentEntry) return undefined;
    const categoryTitle = t(`adhkar.tabs.${key}`);
    const rawTitle =
      currentEntry.transliteration?.trim() ||
      currentEntry.translation?.trim() ||
      currentEntry.arabic?.trim() ||
      categoryTitle;
    const title = rawTitle.length > 80 ? `${rawTitle.slice(0, 77)}...` : rawTitle;
    return {
      title,
      artist: categoryTitle,
      albumTitle: t('home.quickActions.adhkar'),
    };
  }, [currentEntry, key, t]);

  // Tap-to-play: audio never auto-starts; the user presses play explicitly.
  const audio = useAdhkarAudio(currentEntry?.id, { metadata: lockScreenMetadata });

  useEffect(() => {
    return () => {
      clearAdvance();
      audio.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / screenWidth);
    const clamped = Math.max(0, Math.min(entries.length - 1, i));
    setPage(clamped);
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
          accessibilityLabel={t('adhkar.a11y.counter', { count, total: item.count })}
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
                {count > 0 ? (
                  <Chip
                    icon="refresh"
                    onPress={() => {
                      Haptics.selectionAsync();
                      resetEntry(item.id);
                    }}
                    theme={theme}
                    accessibilityLabel={t('adhkar.resetCount')}
                  />
                ) : null}
                <Chip
                  active={showTranslit}
                  label="Aa"
                  onPress={() => setShowTranslit((v) => !v)}
                  theme={theme}
                  accessibilityLabel={t('adhkar.a11y.toggleTransliteration')}
                />
                <Chip
                  active={showTranslation}
                  icon="translate"
                  onPress={() => setShowTranslation((v) => !v)}
                  theme={theme}
                  accessibilityLabel={t('adhkar.a11y.toggleTranslation')}
                />
                <Chip
                  icon="info-outline"
                  onPress={() => showReference(item.reference, item.benefit)}
                  theme={theme}
                  accessibilityLabel={t('adhkar.a11y.showReference')}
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
                  {t('adhkar.completed')}
                </Text>
              </View>
            ) : (
              <Text
                variant="caption"
                color="textMuted"
                style={{ textAlign: 'center', paddingTop: 8, opacity: 0.6 }}
              >
                {t('adhkar.tapToCount')}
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

      {streak > 0 || completedToday ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            paddingVertical: 6,
            backgroundColor: theme.colors.brandSoft,
          }}
        >
          <MaterialIcons
            name={completedToday ? 'check-circle' : 'local-fire-department'}
            size={15}
            color={theme.colors.brand}
          />
          <Text variant="caption" style={{ color: theme.colors.brand, fontWeight: '700' }}>
            {completedToday ? t('adhkar.completedToday') : t('adhkar.streak', { count: streak })}
          </Text>
        </View>
      ) : null}

      <FlatList
        ref={listRef}
        data={entries}
        keyExtractor={(e: Entry) => e.id}
        renderItem={renderItem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumEnd}
        getItemLayout={(_, i) => ({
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
        }}
      >
        <ProgressBar page={page} total={entries.length} theme={theme} isRTL={isRTL} />

        {audio.hasAudio ? <AudioScrubber audio={audio} theme={theme} isRTL={isRTL} /> : null}

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingBottom: 12,
            paddingTop: 8,
            gap: 12,
          }}
        >
          <NavButton
            direction="prev"
            isRTL={isRTL}
            disabled={page === 0}
            onPress={() => goTo(page - 1)}
            theme={theme}
            label={t('adhkar.a11y.prev')}
          />

          <View style={{ alignItems: 'center', justifyContent: 'center', minWidth: 56 }}>
            {audio.hasAudio ? (
              <Pressable
                onPress={() => {
                  if (audio.loading) return;
                  Haptics.selectionAsync();
                  audio.toggle();
                }}
                disabled={audio.loading}
                accessibilityRole="button"
                accessibilityLabel={audio.playing ? t('adhkar.a11y.pause') : t('adhkar.a11y.play')}
                style={({ pressed }) => ({
                  width: 56,
                  height: 56,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 28,
                  backgroundColor: theme.colors.brand,
                  opacity: pressed ? 0.7 : 1,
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
            ) : (
              <Text variant="caption" color="textMuted" style={{ fontWeight: '700' }}>
                {page + 1} / {entries.length}
              </Text>
            )}
          </View>

          <NavButton
            direction="next"
            isRTL={isRTL}
            disabled={page >= entries.length - 1}
            onPress={() => goTo(page + 1)}
            theme={theme}
            label={t('adhkar.a11y.next')}
          />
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
            backgroundColor: theme.colors.overlay,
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
                accessibilityLabel={t('adhkar.a11y.close')}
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
                  {t('adhkar.benefit')}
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

type Theme = ReturnType<typeof useUnistyles>['theme'];

interface NavButtonProps {
  direction: 'prev' | 'next';
  isRTL: boolean;
  disabled: boolean;
  onPress: () => void;
  theme: Theme;
  label: string;
}

function NavButton({ direction, isRTL, disabled, onPress, theme, label }: NavButtonProps) {
  // In RTL "previous" visually points right and "next" points left.
  const pointsLeft = direction === 'prev' ? !isRTL : isRTL;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 22,
        backgroundColor: theme.colors.brandSoft,
        opacity: disabled ? 0.3 : pressed ? 0.7 : 1,
      })}
    >
      <MaterialIcons
        name={pointsLeft ? 'chevron-left' : 'chevron-right'}
        size={26}
        color={theme.colors.brand}
      />
    </Pressable>
  );
}

interface ProgressBarProps {
  page: number;
  total: number;
  theme: Theme;
  isRTL: boolean;
}

function ProgressBar({ page, total, theme, isRTL }: ProgressBarProps) {
  const denom = Math.max(1, total - 1);
  const pct = useSharedValue(0);

  useEffect(() => {
    pct.value = withTiming(Math.max(0, Math.min(1, page / denom)), { duration: 250 });
  }, [page, denom, pct]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${pct.value * 100}%` }));

  return (
    <View
      style={{
        height: 4,
        backgroundColor: theme.colors.brandSoft,
        flexDirection: isRTL ? 'row-reverse' : 'row',
      }}
      accessibilityRole="progressbar"
    >
      <Animated.View style={[{ height: '100%', backgroundColor: theme.colors.brand }, fillStyle]} />
    </View>
  );
}

interface AudioScrubberProps {
  audio: ReturnType<typeof useAdhkarAudio>;
  theme: Theme;
  isRTL: boolean;
}

function fmt(sec: number): string {
  let v = sec;
  if (!Number.isFinite(v) || v < 0) v = 0;
  const m = Math.floor(v / 60);
  const s = Math.floor(v % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function AudioScrubber({ audio, theme, isRTL }: AudioScrubberProps) {
  const [width, setWidth] = useState(0);
  const { duration, position } = audio;
  const ratio = duration > 0 ? Math.max(0, Math.min(1, position / duration)) : 0;

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const seekFromX = (x: number) => {
    if (width <= 0 || duration <= 0) return;
    let r = Math.max(0, Math.min(1, x / width));
    if (isRTL) r = 1 - r;
    audio.seekTo(r * duration);
  };

  if (duration <= 0) return null;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 16,
        paddingTop: 4,
      }}
    >
      <Text variant="caption" color="textMuted" style={{ fontVariant: ['tabular-nums'] }}>
        {fmt(position)}
      </Text>
      <View
        onLayout={onLayout}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e: GestureResponderEvent) => seekFromX(e.nativeEvent.locationX)}
        onResponderMove={(e: GestureResponderEvent) => seekFromX(e.nativeEvent.locationX)}
        style={{ flex: 1, height: 18, justifyContent: 'center' }}
        accessibilityRole="adjustable"
      >
        <View
          style={{
            height: 3,
            borderRadius: 2,
            backgroundColor: theme.colors.brandSoft,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          }}
        >
          <View
            style={{
              width: `${ratio * 100}%`,
              height: '100%',
              borderRadius: 2,
              backgroundColor: theme.colors.brand,
            }}
          />
        </View>
      </View>
      <Text variant="caption" color="textMuted" style={{ fontVariant: ['tabular-nums'] }}>
        {fmt(duration)}
      </Text>
    </View>
  );
}

interface ChipProps {
  active?: boolean;
  label?: string;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  onPress: () => void;
  theme: Theme;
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
