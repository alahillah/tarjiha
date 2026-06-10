import { Pressable, View, I18nManager } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Text } from '@tarjiha/ui';

type IconName = keyof typeof MaterialIcons.glyphMap;

export interface MenuRowProps {
  icon: IconName;
  label: string;
  hint?: string;
  trailing?: string | null;
  /** Interactive trailing control (e.g. a Switch) for rows that aren't links. */
  accessory?: React.ReactNode;
  destructive?: boolean;
  onPress?: () => void;
  isFirst?: boolean;
  isLast?: boolean;
}

export function MenuRow({
  icon,
  label,
  hint,
  trailing,
  accessory,
  destructive = false,
  onPress,
  isFirst = false,
  isLast = false,
}: MenuRowProps) {
  const { theme } = useUnistyles();
  const tint = destructive ? theme.colors.danger : theme.colors.brand;
  const labelColor = destructive ? theme.colors.danger : theme.colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 14,
        paddingHorizontal: 16,
        backgroundColor: pressed ? theme.colors.surfaceMuted : theme.colors.surface,
        borderTopWidth: isFirst ? 1 : 0,
        borderBottomWidth: 1,
        borderColor: theme.colors.border,
        borderTopLeftRadius: isFirst ? 12 : 0,
        borderTopRightRadius: isFirst ? 12 : 0,
        borderBottomLeftRadius: isLast ? 12 : 0,
        borderBottomRightRadius: isLast ? 12 : 0,
      })}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 8,
          backgroundColor: destructive ? theme.colors.surfaceMuted : theme.colors.brandSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MaterialIcons name={icon} size={20} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="body" style={{ color: labelColor, fontWeight: '500' }}>
          {label}
        </Text>
        {hint ? (
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {hint}
          </Text>
        ) : null}
      </View>
      {trailing ? (
        <Text variant="caption" color="textMuted">
          {trailing}
        </Text>
      ) : null}
      {accessory ?? null}
      {onPress && !destructive ? (
        <MaterialIcons name={I18nManager.isRTL ? 'chevron-left' : 'chevron-right'} size={20} color={theme.colors.textMuted} />
      ) : null}
    </Pressable>
  );
}

export function MenuSection({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 8 }}>
      {title ? (
        <Text
          variant="caption"
          color="textMuted"
          style={{ paddingHorizontal: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}
        >
          {title}
        </Text>
      ) : null}
      <View>{children}</View>
    </View>
  );
}
