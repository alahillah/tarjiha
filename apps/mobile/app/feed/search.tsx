import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, I18nManager, Pressable, TextInput, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Card, Text } from '@tarjiha/ui';

import { pickI18n, searchFeed, type FeedSearchResult } from '@/lib/feed';

const SURFACE_ICON: Record<
  FeedSearchResult['surface'],
  'help-outline' | 'verified' | 'chat-bubble-outline'
> = {
  question: 'help-outline',
  answer: 'verified',
  reply: 'chat-bubble-outline',
};

export default function FeedSearchScreen() {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FeedSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  // Debounced search — fires 300ms after typing stops.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearched(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    const handle = setTimeout(async () => {
      try {
        setResults(await searchFeed(q));
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
        setSearched(true);
      }
    }, 300);
    return () => clearTimeout(handle);
  }, [query]);

  const open = useCallback(
    (r: FeedSearchResult) => {
      router.push({
        pathname: '/feed/[postId]',
        params: r.node_id ? { postId: r.post_id, anchor: r.node_id } : { postId: r.post_id },
      });
    },
    [router],
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Stack.Screen options={{ title: t('search.title') }} />

      <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radii.lg,
            borderWidth: 1,
            borderColor: theme.colors.border,
            paddingHorizontal: 14,
          }}
        >
          <MaterialIcons name="search" size={20} color={theme.colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            autoFocus
            placeholder={t('search.placeholder')}
            placeholderTextColor={theme.colors.textMuted}
            returnKeyType="search"
            style={{
              flex: 1,
              paddingVertical: 12,
              fontSize: 16,
              color: theme.colors.text,
              textAlign: I18nManager.isRTL ? 'right' : 'left',
            }}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityRole="button">
              <MaterialIcons name="close" size={18} color={theme.colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <FlatList
        data={results}
        keyExtractor={(r) => `${r.surface}-${r.node_id ?? r.post_id}`}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderItem={({ item }) => {
          const title = pickI18n(item.title, i18n.language);
          return (
            <Pressable
              onPress={() => open(item)}
              style={({ pressed }) => ({ opacity: pressed ? 0.97 : 1 })}
            >
              <Card elevation="low">
                <View
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}
                >
                  <MaterialIcons
                    name={SURFACE_ICON[item.surface]}
                    size={14}
                    color={theme.colors.brand}
                  />
                  <Text variant="caption" color="brand" style={{ fontWeight: '700', fontSize: 11 }}>
                    {t(`search.surfaces.${item.surface}`)}
                  </Text>
                  {item.author_name ? (
                    <Text variant="caption" color="textMuted" numberOfLines={1} style={{ flex: 1 }}>
                      · {item.author_name}
                    </Text>
                  ) : null}
                </View>
                <Text variant="label" numberOfLines={2}>
                  {title}
                </Text>
                {item.snippet ? (
                  <Text
                    variant="bodyMuted"
                    numberOfLines={2}
                    style={{ marginTop: 4, fontSize: 14 }}
                  >
                    {item.snippet}
                  </Text>
                ) : null}
              </Card>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          loading ? (
            <View style={{ paddingTop: 40, alignItems: 'center' }}>
              <ActivityIndicator color={theme.colors.brand} />
            </View>
          ) : (
            <View style={{ paddingTop: 48, alignItems: 'center', paddingHorizontal: 24 }}>
              <MaterialIcons
                name={searched ? 'search-off' : 'search'}
                size={40}
                color={theme.colors.textMuted}
              />
              <Text variant="bodyMuted" style={{ marginTop: 12, textAlign: 'center' }}>
                {searched ? t('search.noResults') : t('search.hint')}
              </Text>
            </View>
          )
        }
      />
    </View>
  );
}
