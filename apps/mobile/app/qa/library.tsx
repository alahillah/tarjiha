import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Stack as NavStack } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Card, Stack, Text } from '@tarjiha/ui';

import {
  type AppLocale,
  type QaLibraryItem,
  listKnowledgeLocalized,
  reportContent,
  searchKnowledgeLocalized,
  voteKnowledge,
} from '@/lib/qa';

type Theme = ReturnType<typeof useUnistyles>['theme'];

// The public, browsable knowledge base — reachable outside any mosque. Every card
// is shown in the viewer's language (auto-translated on publish), with the
// original one tap away.
export default function LibraryScreen() {
  const { t, i18n } = useTranslation('qa');
  const { theme } = useUnistyles();
  const loc = (i18n.language || 'en').slice(0, 2).toLowerCase();
  const locale: AppLocale = loc === 'ar' || loc === 'ur' ? (loc as AppLocale) : 'en';

  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<QaLibraryItem[]>([]);
  const [hits, setHits] = useState<QaLibraryItem[]>([]);

  const refresh = useCallback(async () => {
    setItems(await listKnowledgeLocalized({ locale, limit: 30 }));
  }, [locale]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await refresh();
      } catch (e) {
        if (!cancelled) Alert.alert(String((e as Error)?.message ?? e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setHits([]);
      return;
    }
    const handle = setTimeout(async () => {
      try {
        setHits(await searchKnowledgeLocalized({ query: q, locale, limit: 15 }));
      } catch {
        // best-effort search
      }
    }, 350);
    return () => clearTimeout(handle);
  }, [query, locale]);

  const vote = async (id: string, helpful: boolean) => {
    try {
      await voteKnowledge(id, helpful);
      Alert.alert(t('kb.thanksFeedback'));
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    }
  };

  const report = (id: string) => {
    Alert.prompt?.(t('report.title'), t('report.reasonPlaceholder'), async (reason?: string) => {
      if (!reason?.trim()) return;
      try {
        await reportContent({ targetType: 'knowledge', targetId: id, reason: reason.trim() });
        Alert.alert(t('report.done'));
      } catch (e) {
        Alert.alert(String((e as Error)?.message ?? e));
      }
    });
  };

  const isSearching = query.trim().length >= 3;
  const browse = isSearching ? hits : items;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('library.title'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.lg }}>
        <Stack gap="md">
          <Text variant="bodyMuted">{t('library.subtitle')}</Text>

          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('library.searchPlaceholder')}
            placeholderTextColor={theme.colors.textMuted}
            style={{
              borderWidth: 1,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.md,
              paddingHorizontal: theme.spacing.md,
              paddingVertical: theme.spacing.sm,
              color: theme.colors.text,
              backgroundColor: theme.colors.surface,
            }}
          />

          {loading ? (
            <View style={{ paddingVertical: theme.spacing.xl, alignItems: 'center' }}>
              <ActivityIndicator color={theme.colors.brand} />
            </View>
          ) : browse.length === 0 ? (
            <Text variant="bodyMuted">
              {isSearching ? t('library.noResults') : t('library.empty')}
            </Text>
          ) : (
            <Stack gap="sm">
              {browse.map((k) => (
                <LibraryCard key={k.id} item={k} theme={theme} onVote={vote} onReport={report} />
              ))}
            </Stack>
          )}
        </Stack>
      </ScrollView>
    </View>
  );
}

function LibraryCard({
  item,
  theme,
  onVote,
  onReport,
}: {
  item: QaLibraryItem;
  theme: Theme;
  onVote: (id: string, helpful: boolean) => void;
  onReport: (id: string) => void;
}) {
  const { t } = useTranslation('qa');
  const { t: tc } = useTranslation('common');
  const [showOriginal, setShowOriginal] = useState(false);

  const translated = item.is_translated;
  const showingOriginal = !translated || showOriginal;
  const question = showingOriginal ? item.question_original : item.question;
  const answer = showingOriginal ? item.answer_original : item.answer;
  const origName = tc(`language.${item.language}` as const);

  return (
    <Card>
      <Stack gap="xs">
        {translated ? (
          <Pressable
            onPress={() => setShowOriginal((v) => !v)}
            hitSlop={6}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}
          >
            <MaterialIcons name="translate" size={14} color={theme.colors.brandStrong} />
            <Text variant="caption" style={{ color: theme.colors.brandStrong }}>
              {showOriginal ? origName : t('library.translatedFrom', { language: origName })}
            </Text>
            <Text variant="caption" style={{ color: theme.colors.textMuted }}>
              {'· '}
              {showOriginal ? t('library.viewTranslation') : t('library.viewOriginal')}
            </Text>
          </Pressable>
        ) : null}

        <Text variant="label">{question}</Text>
        <Text>{answer}</Text>

        {translated && item.is_machine && !showingOriginal ? (
          <Text variant="caption" style={{ color: theme.colors.textMuted, fontStyle: 'italic' }}>
            {t('library.machineNote')}
          </Text>
        ) : null}

        {item.madhhab ? <Text variant="caption">{item.madhhab}</Text> : null}

        <View
          style={{
            flexDirection: 'row',
            gap: theme.spacing.md,
            flexWrap: 'wrap',
            marginTop: 2,
          }}
        >
          <Pressable onPress={() => onVote(item.id, true)}>
            <Text variant="caption">👍 {t('kb.helpful')}</Text>
          </Pressable>
          <Pressable onPress={() => onVote(item.id, false)}>
            <Text variant="caption">👎 {t('kb.notHelpful')}</Text>
          </Pressable>
          <Pressable onPress={() => onReport(item.id)}>
            <Text variant="caption" color="textMuted">
              ⚑ {t('thread.report')}
            </Text>
          </Pressable>
        </View>
      </Stack>
    </Card>
  );
}
