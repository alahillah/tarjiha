import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Text } from '@tarjiha/ui';

import type { FeedPostStatus } from '@/lib/feed';

type IconName = keyof typeof MaterialIcons.glyphMap;

/**
 * Theme-aware status pill. The previous version hardcoded light-mode hex
 * colors (e.g. #FFF3CD) which rendered as unreadable bright blobs in dark
 * mode — these now derive from the active theme and pair an icon with the
 * label for faster scanning.
 */
export function PostStatusBadge({
  status,
  size = 'md',
}: {
  status: FeedPostStatus;
  size?: 'sm' | 'md';
}) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();

  const config: Record<FeedPostStatus, { icon: IconName; bg: string; fg: string }> = {
    pending_sheikh: {
      icon: 'schedule',
      bg: `${theme.colors.warning}22`,
      fg: theme.colors.warning,
    },
    answered_private: {
      icon: 'lock-outline',
      bg: theme.colors.surfaceMuted,
      fg: theme.colors.textMuted,
    },
    published: {
      icon: 'verified',
      bg: theme.colors.brandSoft,
      fg: theme.colors.brand,
    },
  };

  const c = config[status];
  const fontSize = size === 'sm' ? 11 : 12;
  const iconSize = size === 'sm' ? 12 : 14;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: theme.radii.pill,
        backgroundColor: c.bg,
      }}
    >
      <MaterialIcons name={c.icon} size={iconSize} color={c.fg} />
      <Text variant="caption" style={{ color: c.fg, fontWeight: '600', fontSize }}>
        {t(`status.${status}`)}
      </Text>
    </View>
  );
}
