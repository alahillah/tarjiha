import { useMemo } from 'react';
import { Text as RNText, View, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

/**
 * Curated avatar palette — saturated mid-tones that keep white text legible in
 * both light and dark themes. A person's initials always map to the same color
 * so identity stays visually stable across the feed.
 */
const AVATAR_PALETTE = [
  '#2c6fb5', // blue
  '#7b4ea3', // plum
  '#c0392b', // red
  '#b07219', // amber
  '#157a6e', // teal
  '#b5455f', // rose
  '#4a6fa5', // steel
  '#6a8e2f', // olive
  '#8a5a44', // brown
  '#5b5fc7', // indigo
] as const;

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0; // force 32-bit
  }
  return Math.abs(hash);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '؟';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export interface AvatarProps {
  name: string;
  size?: number;
  /** `sheikh` renders the brand color and a verified seal by default. */
  variant?: 'user' | 'sheikh';
  /** Force the verified seal on/off, overriding the variant default. */
  verified?: boolean;
  style?: ViewStyle;
}

/**
 * Deterministic initials avatar. Verified scholars get a gold seal in the
 * trailing-bottom corner — green avatar + gold check is the classic
 * mosque/calligraphy pairing and instantly signals scholarly authority.
 */
export function Avatar({ name, size = 40, variant = 'user', verified, style }: AvatarProps) {
  const { theme } = useUnistyles();
  const showSeal = verified ?? variant === 'sheikh';
  const safeName = name?.trim() || '?';

  const backgroundColor = useMemo(
    () =>
      variant === 'sheikh'
        ? theme.colors.brand
        : AVATAR_PALETTE[hashString(safeName) % AVATAR_PALETTE.length],
    [variant, safeName, theme.colors.brand],
  );

  const sealSize = Math.round(size * 0.42);

  return (
    <View style={[{ width: size, height: size }, style]}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <RNText
          allowFontScaling={false}
          style={{
            color: '#fff',
            fontWeight: '700',
            fontSize: Math.round(size * 0.4),
            lineHeight: Math.round(size * 0.46),
          }}
        >
          {getInitials(safeName)}
        </RNText>
      </View>

      {showSeal ? (
        <View
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            borderRadius: sealSize,
            backgroundColor: theme.colors.surface,
            padding: 1.5,
          }}
        >
          <MaterialIcons name="verified" size={sealSize} color={theme.colors.accent} />
        </View>
      ) : null}
    </View>
  );
}
