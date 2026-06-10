import { View } from 'react-native';

import { Card } from '@tarjiha/ui';

import { Skeleton } from '@/components/ui/Skeleton';

function SkeletonCard() {
  return (
    <Card elevation="low">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Skeleton width={28} height={28} radius={14} />
        <Skeleton width={110} height={12} />
        <Skeleton width={48} height={11} />
      </View>
      <View style={{ marginTop: 12 }}>
        <Skeleton width="92%" height={16} />
      </View>
      <View style={{ marginTop: 12 }}>
        <Skeleton width="100%" height={240} radius={12} />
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
