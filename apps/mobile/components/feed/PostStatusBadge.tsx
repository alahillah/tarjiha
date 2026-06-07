import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Text } from '@tarjiha/ui';

import type { FeedPostStatus } from '@/lib/feed';

const STATUS_COLORS: Record<FeedPostStatus, { bg: string; text: string }> = {
  pending_sheikh: { bg: '#FFF3CD', text: '#856404' },
  answered_private: { bg: '#E2E3E5', text: '#383D41' },
  published: { bg: '#D4EDDA', text: '#155724' },
};

export function PostStatusBadge({ status }: { status: FeedPostStatus }) {
  const { t } = useTranslation('feed');
  const colors = STATUS_COLORS[status];

  return (
    <View
      style={{
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
        backgroundColor: colors.bg,
        alignSelf: 'flex-start',
      }}
    >
      <Text variant="caption" style={{ color: colors.text, fontWeight: '600', fontSize: 11 }}>
        {t(`status.${status}`)}
      </Text>
    </View>
  );
}
