import { View } from 'react-native';

import { Card } from '@tarjiha/ui';

import { Skeleton } from '@/components/ui/Skeleton';

function SkeletonCard() {
  return (
    <Card elevation="low">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Skeleton width={38} height={38} radius={19} />
        <View style={{ gap: 6 }}>
          <Skeleton width={120} height={13} />
          <Skeleton width={64} height={11} />
        </View>
      </View>
      <View style={{ marginTop: 14, gap: 8 }}>
        <Skeleton width="92%" height={16} />
        <Skeleton width="70%" height={14} />
      </View>
      <View style={{ marginTop: 14 }}>
        <Skeleton width="100%" height={56} radius={10} />
      </View>
    </Card>
  );
}

/**
 * Placeholder list shown during the first load of any feed-style screen.
 * Relies on the parent container for horizontal padding so it can drop in as a
 * FlatList `ListEmptyComponent` without doubling insets.
 */
export function FeedListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View style={{ gap: 10, paddingTop: 4 }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </View>
  );
}
