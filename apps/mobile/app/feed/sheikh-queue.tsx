import { FlatList, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Box, Card, Stack, Text } from '@tarjiha/ui';

import { useSheikhQueue } from '@/hooks/use-feed';
import { pickI18n, timeAgo, type SheikhQueueItem } from '@/lib/feed';

function QueueRow({ post }: { post: SheikhQueueItem }) {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();
  const router = useRouter();
  const title = pickI18n(post.title, i18n.language);
  const body = pickI18n(post.body, i18n.language);
  const category = pickI18n(post.category_name, i18n.language);
  const ago = timeAgo(post.created_at);

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/feed/[postId]', params: { postId: post.id } })}
      accessibilityRole="button"
    >
      <Card>
        <Stack gap="sm">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {category ? (
              <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: theme.colors.brandSoft }}>
                <Text variant="caption" color="brand" style={{ fontSize: 11 }}>{category}</Text>
              </View>
            ) : null}
            {!post.assigned_sheikh_id ? (
              <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: '#FFF3CD' }}>
                <Text variant="caption" style={{ color: '#856404', fontSize: 11, fontWeight: '600' }}>
                  Pool
                </Text>
              </View>
            ) : null}
            <Text variant="caption" style={{ flex: 1, textAlign: 'right' }}>
              {t(ago.key, ago.vars)}
            </Text>
          </View>
          <Text variant="headingSm" numberOfLines={2}>{title}</Text>
          {body ? (
            <Text variant="bodyMuted" numberOfLines={2}>{body}</Text>
          ) : null}
          <Text variant="caption" color="textMuted">{post.author_name}</Text>
        </Stack>
      </Card>
    </Pressable>
  );
}

export default function SheikhQueueScreen() {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const { posts, isLoading, refresh } = useSheikhQueue();

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <QueueRow post={item} />}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingTop: 12, paddingBottom: insets.bottom + 32 }}
        refreshing={isLoading}
        onRefresh={refresh}
        ListEmptyComponent={
          !isLoading ? (
            <Box padding="xl" style={{ alignItems: 'center' }}>
              <MaterialIcons name="check-circle-outline" size={40} color={theme.colors.textMuted} />
              <Text variant="bodyMuted" style={{ marginTop: 8 }}>
                {t('sheikh.queueEmpty')}
              </Text>
            </Box>
          ) : null
        }
      />
    </View>
  );
}
