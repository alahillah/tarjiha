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
  editKnowledge,
  listKnowledge,
  listMyThreads,
  reportContent,
  searchKnowledge,
  setKnowledgeVisibility,
  voteKnowledge,
} from '@/lib/qa';
import { can, getMyMosquePermissions } from '@/lib/permissions';
import { ProGate } from '@/components/pro-gate';
import { ConversationRow } from '@/components/qa/ConversationRow';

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
  const [canModerate, setCanModerate] = useState(false);

  const refresh = useCallback(async () => {
    const [list, threads, perms] = await Promise.all([
      listKnowledge({ mosqueId, limit: 20 }),
      listMyThreads(),
      getMyMosquePermissions(mosqueId),
    ]);
    setKb(list);
    setMine(threads.filter((th) => th.mosque_id === mosqueId));
    setCanTriage(can(perms, 'questions.triage'));
    setCanModerate(can(perms, 'questions.moderate'));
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

  const unpublish = (id: string) => {
    Alert.alert(t('kb.unpublishTitle'), t('kb.unpublishConfirm'), [
      { text: t('kb.cancel'), style: 'cancel' },
      {
        text: t('kb.unpublish'),
        style: 'destructive',
        onPress: async () => {
          try {
            await setKnowledgeVisibility(id, 'private');
            Alert.alert(t('kb.unpublished'));
            await refresh();
          } catch (e) {
            Alert.alert(String((e as Error)?.message ?? e));
          }
        },
      },
    ]);
  };

  const editAnswer = (k: { id: string; question: string; answer: string; madhhab: string | null }) => {
    Alert.prompt?.(
      t('kb.editTitle'),
      t('publish.answer'),
      async (answer?: string) => {
        if (!answer?.trim()) return;
        try {
          await editKnowledge({
            knowledgeId: k.id,
            question: k.question,
            answer: answer.trim(),
            madhhab: k.madhhab,
          });
          Alert.alert(t('kb.edited'));
          await refresh();
        } catch (e) {
          Alert.alert(String((e as Error)?.message ?? e));
        }
      },
      'plain-text',
      k.answer,
    );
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
          <Stack gap="xs">
            <Text variant="headingSm">{t('myQuestions')}</Text>
            {mine.map((th) => (
              <ConversationRow
                key={th.id}
                title={th.title}
                avatarText={th.title}
                timestamp={th.last_message_at}
                snippet={th.last_snippet}
                isAnswer={th.last_is_answer}
                attachmentType={th.last_attachment_type}
                statusLabel={t(`status.${th.status}` as const)}
                unreadCount={th.unread_count}
                onPress={() =>
                  router.push({
                    pathname: '/qa/[threadId]',
                    params: { threadId: th.id },
                  })
                }
              />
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
                  <View style={{ flexDirection: 'row', gap: theme.spacing.md, flexWrap: 'wrap' }}>
                    <Pressable onPress={() => vote(k.id, true)}>
                      <Text variant="caption">👍 {t('kb.helpful')}</Text>
                    </Pressable>
                    <Pressable onPress={() => vote(k.id, false)}>
                      <Text variant="caption">👎 {t('kb.notHelpful')}</Text>
                    </Pressable>
                    <Pressable onPress={() => report(k.id)}>
                      <Text variant="caption" color="textMuted">
                        ⚑ {t('thread.report')}
                      </Text>
                    </Pressable>
                    {canModerate ? (
                      <>
                        <Pressable
                          onPress={() =>
                            editAnswer({
                              id: k.id,
                              question: k.question,
                              answer: k.answer,
                              madhhab: k.madhhab,
                            })
                          }
                        >
                          <Text variant="caption" color="brand">
                            ✎ {t('kb.edit')}
                          </Text>
                        </Pressable>
                        <Pressable onPress={() => unpublish(k.id)}>
                          <Text variant="caption" color="danger">
                            🗑 {t('kb.unpublish')}
                          </Text>
                        </Pressable>
                      </>
                    ) : null}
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
