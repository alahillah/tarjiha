import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Text } from '@tarjiha/ui';

type IconName = keyof typeof MaterialIcons.glyphMap;

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Pill-track segmented control — the single switcher used across tabs
 * (feed All/Mine, discover Find/Add). Active segment is a raised surface
 * "thumb"; selection gives a light haptic tick.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: SegmentedControlProps<T>) {
  const { theme } = useUnistyles();

  const select = (next: T) => {
    if (next === value) return;
    Haptics.selectionAsync().catch(() => {});
    onChange(next);
  };

  return (
    <View
      accessibilityRole="tablist"
      style={[
        {
          flexDirection: 'row',
          padding: theme.spacing.xs,
          borderRadius: theme.radii.pill,
          backgroundColor: theme.colors.surfaceMuted,
        },
        style,
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => select(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              paddingVertical: theme.spacing.sm,
              borderRadius: theme.radii.pill,
              backgroundColor: active ? theme.colors.surface : theme.colors.transparent,
              ...(active
                ? {
                    shadowColor: '#000',
                    shadowOpacity: 0.08,
                    shadowRadius: 4,
                    shadowOffset: { width: 0, height: 1 },
                    elevation: 1,
                  }
                : {}),
            }}
          >
            {opt.icon ? (
              <MaterialIcons
                name={opt.icon}
                size={18}
                color={active ? theme.colors.brand : theme.colors.textMuted}
              />
            ) : null}
            <Text
              variant="caption"
              style={{
                fontSize: theme.fontSizes.sm,
                fontWeight: active ? '700' : '500',
                color: active ? theme.colors.text : theme.colors.textMuted,
              }}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
