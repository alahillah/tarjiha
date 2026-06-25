import { Modal, Pressable, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';

import { Text } from '@tarjiha/ui';

import { PressableScale } from '@/components/ui/PressableScale';
import { SOURCE_DEVICE, type PrayerSourceController } from '@/hooks/use-prayer-source';
import { pickLocalizedName } from '@/lib/mosques';

type Props = {
  controller: PrayerSourceController;
  /** 'compact' = inline "Showing X ›" caption; 'full' = bordered pill row. */
  variant?: 'compact' | 'full';
};

/**
 * The active-source trigger + bottom-sheet picker (joined mosques + "my current
 * location" for travel). Shared by the Home hero host and the Prayer detail
 * screen via a single `usePrayerSource` controller, so a choice on one reflects
 * on the other.
 */
export function PrayerSourceSwitcher({ controller, variant = 'compact' }: Props) {
  const { t, i18n } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const localeKey = i18n.language || 'en';

  if (!controller.showSwitcher) {
    return <Text variant="caption" color="textMuted">{t('home.basedOnDevice')}</Text>;
  }

  const trigger =
    variant === 'full' ? (
      <PressableScale
        haptic="selection"
        onPress={() => controller.setPickerOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('home.switchSource')}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingVertical: 12,
          paddingHorizontal: 14,
          borderRadius: theme.radii.lg,
          borderWidth: 1,
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
        }}
      >
        <MaterialIcons
          name={controller.activeId === SOURCE_DEVICE ? 'my-location' : 'mosque'}
          size={20}
          color={theme.colors.brand}
        />
        <View style={{ flex: 1 }}>
          <Text variant="caption" color="textMuted">{t('home.showing')}</Text>
          <Text variant="body" weight="semibold" numberOfLines={1}>
            {controller.sourceLabel}
          </Text>
        </View>
        <MaterialIcons name="unfold-more" size={20} color={theme.colors.textMuted} />
      </PressableScale>
    ) : (
      <Pressable
        onPress={() => controller.setPickerOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('home.switchSource')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 }}
      >
        <Text variant="caption" color="textMuted">{t('home.showing')}</Text>
        <Text
          variant="caption"
          style={{ color: theme.colors.brand, fontWeight: '600', marginLeft: 4 }}
        >
          {controller.sourceLabel}
        </Text>
        <MaterialIcons name="expand-more" size={18} color={theme.colors.brand} style={{ marginLeft: -2 }} />
      </Pressable>
    );

  return (
    <>
      {trigger}

      <Modal
        visible={controller.pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => controller.setPickerOpen(false)}
      >
        <Pressable
          onPress={() => controller.setPickerOpen(false)}
          style={{ flex: 1, backgroundColor: theme.colors.overlay, justifyContent: 'flex-end' }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              backgroundColor: theme.colors.surface,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              paddingHorizontal: 16,
              paddingTop: 12,
              paddingBottom: Math.max(32, insets.bottom + 16),
              gap: 8,
            }}
          >
            <View
              style={{
                alignSelf: 'center',
                width: 36,
                height: 4,
                borderRadius: 2,
                backgroundColor: theme.colors.border,
                marginBottom: 12,
              }}
            />
            <Text variant="headingSm" style={{ marginBottom: 4 }}>
              {t('home.switchSource')}
            </Text>
            {controller.mosques.map((m) => {
              const label = pickLocalizedName(m.name, localeKey) || t('home.aMosque');
              const isActive = controller.activeId === m.id;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => void controller.selectSource(m.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isActive }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 14,
                    paddingHorizontal: 14,
                    borderRadius: 12,
                    backgroundColor: isActive ? theme.colors.brandSoft : 'transparent',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <MaterialIcons name="mosque" size={22} color={theme.colors.text} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="body">{label}</Text>
                      {m.city ? <Text variant="caption" color="textMuted">{m.city}</Text> : null}
                    </View>
                  </View>
                  {isActive ? <MaterialIcons name="check" size={20} color={theme.colors.brand} /> : null}
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => void controller.selectSource(SOURCE_DEVICE)}
              accessibilityRole="radio"
              accessibilityState={{ selected: controller.activeId === SOURCE_DEVICE }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 14,
                paddingHorizontal: 14,
                borderRadius: 12,
                backgroundColor:
                  controller.activeId === SOURCE_DEVICE ? theme.colors.brandSoft : 'transparent',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <MaterialIcons name="my-location" size={22} color={theme.colors.text} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="body">{t('home.myLocation')}</Text>
                  <Text variant="caption" color="textMuted">{t('home.useDeviceHint')}</Text>
                </View>
              </View>
              {controller.activeId === SOURCE_DEVICE ? (
                <MaterialIcons name="check" size={20} color={theme.colors.brand} />
              ) : null}
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
