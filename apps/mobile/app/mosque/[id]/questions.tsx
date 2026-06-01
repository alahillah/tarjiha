import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Stack as NavStack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import {
  type AppLocale,
  type QaKnowledgeItem,
  type QaSearchHit,
  type QaThreadListItem,
  listKnowledge,
  listMyThreads,
  searchKnowledge,
  voteKnowledge,
} from '@/lib/qa';
import { can, getMyMosquePermissions } from '@/lib/permissions';
import { ProGate } from '@/components/pro-gate';
import { formatDateTime } from '@/lib/datetime';

export default function MosqueQuestionsScreen() {
  const { id: mosqueId } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation('qa');
  const { theme } = useUnistyles();

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('title'), headerShown: true }} />
      <ProGate mosqueId={mosqueId} feature="questions">
        <Inner mosqueId={mosqueId} />
      </ProGate>
    </View>
  );
}

function Inner({ mosqueId }: { mosqueId: string }) {
  const { t, i18n } = useTranslation('qa');
  const { theme } = useUnistyles();
  const lang = ((i18n.language as AppLocale) || 'en') as AppLocale;

  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<QaSearchHit[]>([]);
  const [kb, setKb] = useState<QaKnowledgeItem[]>([]);
  const [mine, setMine] = useState<QaThreadListItem[]>([]);
  const [canTriage, setCanTriage] = useState(false);

  const refresh = useCallback(async () => {
    const [list, threads, perms] = await Promise.all([
      listKnowledge({ mosqueId, limit: 20 }),
      listMyThreads(),
      getMyMosquePermissions(mosqueId),
    ]);
    setKb(list);
    setMine(threads.filter((th) => th.mosque_id === mosqueId));
    setCanTriage(can(perms, 'questions.triage'));
  }, [mosqueId]);

  useFocusEffect(
    useCallback(() => {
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
    }, [refresh]),
  );

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setHits([]);
      return;
    }
    const handle = setTimeout(async () => {
      try {
        setHits(await searchKnowledge({ query: q, mosqueId, language: lang, limit: 8 }));
      } catch {
        // best-effort
      }
    }, 350);
    return () => clearTimeout(handle);
  }, [query, mosqueId, lang]);

  const vote = async (id: string, helpful: boolean) => {
    try {
      await voteKnowledge(id, helpful);
      Alert.alert(t('kb.thanksFeedback'));
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    }
  };

  const goAsk = () =>
    router.push({ pathname: '/qa/ask', params: { mosqueId, scope: 'mosque' } });

  if (loading) {
    return (
      <View style={{ padding: theme.spacing.xl, alignItems: 'center' }}>
        <ActivityIndicator color={theme.colors.brand} />
      </View>
    );
  }

  const browse = query.trim().length >= 3 ? hits : kb;

  return (
    <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.lg }}>
      <Stack gap="lg">
        <Button label={t('cta')} onPress={goAsk} />
        {canTriage ? (
          <Button
            label={t('inbox.mosqueTitle')}
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/mosque/[id]/imam-inbox', params: { id: mosqueId } })
            }
          />
        ) : null}

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('kb.searchPlaceholder')}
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

        {mine.length > 0 ? (
          <Stack gap="sm">
            <Text variant="headingSm">{t('myQuestions')}</Text>
            {mine.map((th) => (
              <Pressable
                key={th.id}
                onPress={() =>
                  router.push({ pathname: '/qa/[threadId]', params: { threadId: th.id } })
                }
              >
                <Card>
                  <Stack gap="xs">
                    <Text variant="label">{th.title}</Text>
                    <Text variant="caption">
                      {t(`status.${th.status}` as const)} ·{' '}
                      {formatDateTime(th.last_message_at, i18n.language)}
                    </Text>
                  </Stack>
                </Card>
              </Pressable>
            ))}
          </Stack>
        ) : null}

        <Stack gap="sm">
          <Text variant="headingSm">{t('kb.title')}</Text>
          {browse.length === 0 ? (
            <Stack gap="sm">
              <Text variant="bodyMuted">{t('kb.noResults')}</Text>
              <Button label={t('kb.askInstead')} variant="ghost" onPress={goAsk} />
            </Stack>
          ) : (
            browse.map((k) => (
              <Card key={k.id}>
                <Stack gap="xs">
                  <Text variant="label">{k.question}</Text>
                  <Text>{k.answer}</Text>
                  {k.madhhab ? (
                    <Text variant="caption">{k.madhhab}</Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
                    <Pressable onPress={() => vote(k.id, true)}>
                      <Text variant="caption">👍 {t('kb.helpful')}</Text>
                    </Pressable>
                    <Pressable onPress={() => vote(k.id, false)}>
                      <Text variant="caption">👎 {t('kb.notHelpful')}</Text>
                    </Pressable>
                  </View>
                </Stack>
              </Card>
            ))
          )}
        </Stack>
      </Stack>
    </ScrollView>
  );
}
