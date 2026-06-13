import { useEffect, useRef } from 'react';
import { Animated, Modal, Platform, Pressable, Text as RNText, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { Text } from '@tarjiha/ui';

import { toArabicIndicDigits } from '@/components/quran/format';
import type { ReadingPalette } from '@/components/quran/reading-theme';
import {
  FONT_SCALE_MAX,
  FONT_SCALE_MIN,
  useQuranSettings,
} from '@/hooks/use-quran-settings';
import type { QuranReadingTheme } from '@/lib/quran/types';

/**
 * Immersive reader overlay: a top bar (back · location · bookmark · settings)
 * and a bottom slot (audio bar), fading on center tap so nothing distracts
 * from the page.
 */

const READING_THEMES: QuranReadingTheme[] = ['auto', 'light', 'sepia', 'dark'];
const RECITERS = ['husary', 'abdulbasit'];
const FONT_SCALE_STEP = 0.05;

// The KFGQPC font renders U+066A (٪) as an ornamental medallion, not a clean
// percent sign, so the symbol is drawn in the system Arabic font instead.
const SYSTEM_ARABIC_FONT = Platform.select({ ios: 'Geeza Pro', android: 'sans-serif', default: 'System' });

export function ReaderChrome({
  visible,
  palette,
  title,
  subtitle,
  bookmarked,
  onBack,
  onToggleBookmark,
  insets,
  settingsOpen,
  onSettingsOpenChange,
  children,
}: {
  visible: boolean;
  palette: ReadingPalette;
  title: string;
  subtitle: string;
  bookmarked: boolean;
  onBack: () => void;
  onToggleBookmark: () => void;
  insets: EdgeInsets;
  settingsOpen: boolean;
  onSettingsOpenChange: (open: boolean) => void;
  children?: React.ReactNode;
}) {
  const { t } = useTranslation('mosque');
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [opacity, visible]);

  return (
    <>
      <Animated.View
        pointerEvents={visible ? 'box-none' : 'none'}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          opacity,
          backgroundColor: palette.chrome,
          paddingTop: insets.top,
          borderBottomWidth: 1,
          borderBottomColor: palette.line,
        }}
      >
        <View
          style={{
            height: 48,
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 8,
            gap: 4,
          }}
        >
          <ChromeIconButton
            icon="arrow-back"
            color={palette.ink}
            onPress={onBack}
            label={t('quran.a11y.back')}
          />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text variant="body" style={{ color: palette.ink, fontWeight: '700' }} numberOfLines={1}>
              {title}
            </Text>
            <Text variant="caption" style={{ color: palette.muted }} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          <ChromeIconButton
            icon={bookmarked ? 'bookmark' : 'bookmark-border'}
            color={bookmarked ? palette.marker : palette.ink}
            onPress={onToggleBookmark}
            label={t('quran.ayah.bookmark')}
          />
          <ChromeIconButton
            icon="tune"
            color={palette.ink}
            onPress={() => onSettingsOpenChange(true)}
            label={t('quran.settings.title')}
          />
        </View>
      </Animated.View>

      <Animated.View
        pointerEvents={visible ? 'box-none' : 'none'}
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          opacity,
          backgroundColor: palette.chrome,
          paddingBottom: insets.bottom,
          borderTopWidth: 1,
          borderTopColor: palette.line,
        }}
      >
        {children}
      </Animated.View>

      <ReaderSettingsSheet
        visible={settingsOpen}
        palette={palette}
        onClose={() => onSettingsOpenChange(false)}
        insets={insets}
      />
    </>
  );
}

function ChromeIconButton({
  icon,
  color,
  onPress,
  label,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  color: string;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ padding: 8, opacity: pressed ? 0.6 : 1 })}
    >
      <MaterialIcons name={icon} size={22} color={color} />
    </Pressable>
  );
}

function ReaderSettingsSheet({
  visible,
  palette,
  onClose,
  insets,
}: {
  visible: boolean;
  palette: ReadingPalette;
  onClose: () => void;
  insets: EdgeInsets;
}) {
  const { t } = useTranslation('mosque');
  const { settings, setSetting } = useQuranSettings();

  const stepFont = (direction: 1 | -1) => {
    const next = Math.round((settings.fontScale + direction * FONT_SCALE_STEP) * 100) / 100;
    setSetting('fontScale', Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, next)));
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={onClose} />
      <View
        style={{
          backgroundColor: palette.page,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          padding: 20,
          paddingBottom: 20 + insets.bottom,
          gap: 18,
        }}
      >
        <Text variant="headingSm" style={{ color: palette.ink }}>
          {t('quran.settings.title')}
        </Text>

        <View style={{ gap: 8 }}>
          <Text variant="caption" style={{ color: palette.muted, fontWeight: '700' }}>
            {t('quran.settings.readingTheme')}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {READING_THEMES.map((themeKey) => {
              const active = settings.readingTheme === themeKey;
              return (
                <Pressable
                  key={themeKey}
                  onPress={() => setSetting('readingTheme', themeKey)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => ({
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 18,
                    borderWidth: 1.5,
                    borderColor: active ? palette.marker : palette.line,
                    backgroundColor: active ? palette.highlight : 'transparent',
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Text
                    variant="caption"
                    style={{ color: active ? palette.marker : palette.ink, fontWeight: '700' }}
                  >
                    {t(`quran.settings.theme_${themeKey}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text variant="caption" style={{ color: palette.muted, fontWeight: '700' }}>
            {t('quran.settings.reciter')}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {RECITERS.map((reciterKey) => {
              const active = settings.reciter === reciterKey;
              return (
                <Pressable
                  key={reciterKey}
                  onPress={() => setSetting('reciter', reciterKey)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => ({
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 18,
                    borderWidth: 1.5,
                    borderColor: active ? palette.marker : palette.line,
                    backgroundColor: active ? palette.highlight : 'transparent',
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Text
                    variant="caption"
                    style={{ color: active ? palette.marker : palette.ink, fontWeight: '700' }}
                  >
                    {t(`quran.audio.${reciterKey}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text variant="caption" style={{ color: palette.muted, fontWeight: '700' }}>
            {t('quran.settings.fontSize')}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Pressable
              onPress={() => stepFont(-1)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('quran.settings.fontSmaller')}
              style={({ pressed }) => ({
                width: 40,
                height: 40,
                borderRadius: 20,
                borderWidth: 1.5,
                borderColor: palette.line,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <MaterialIcons name="remove" size={20} color={palette.ink} />
            </Pressable>
            {/* RNText: the ui Text lineHeight clips the KFGQPC ascenders. */}
            <RNText
              allowFontScaling={false}
              style={{
                fontFamily: 'UthmanicHafs',
                fontSize: 22,
                color: palette.ink,
                minWidth: 64,
                textAlign: 'center',
              }}
            >
              {toArabicIndicDigits(Math.round(settings.fontScale * 100))}
              <RNText style={{ fontFamily: SYSTEM_ARABIC_FONT, fontSize: 17 }}>٪</RNText>
            </RNText>
            <Pressable
              onPress={() => stepFont(1)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('quran.settings.fontBigger')}
              style={({ pressed }) => ({
                width: 40,
                height: 40,
                borderRadius: 20,
                borderWidth: 1.5,
                borderColor: palette.line,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <MaterialIcons name="add" size={20} color={palette.ink} />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
