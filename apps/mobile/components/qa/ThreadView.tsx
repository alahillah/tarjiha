import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import {
  type QaMessage,
  type QaStatus,
  type QaThreadDetail,
  claimThread,
  getThread,
  listThreadMessages,
  postMessage,
  publishAnswer,
  reportContent,
  setThreadStatus,
  subscribeToThread,
} from '@/lib/qa';
import { formatDateTime } from '@/lib/datetime';

export function QaThreadView({ threadId }: { threadId: string }) {
  const { t, i18n } = useTranslation('qa');
  const { theme } = useUnistyles();

  const [loading, setLoading] = useState(true);
  const [thread, setThread] = useState<QaThreadDetail | null>(null);
  const [messages, setMessages] = useState<QaMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [asAnswer, setAsAnswer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [pubQ, setPubQ] = useState('');
  const [pubA, setPubA] = useState('');
  const [pubMadhhab, setPubMadhhab] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  const refresh = useCallback(async () => {
    const [th, msgs] = await Promise.all([
      getThread(threadId),
      listThreadMessages(threadId),
    ]);
    setThread(th);
    setMessages(msgs);
  }, [threadId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await refresh();
      } catch {
        if (!cancelled) Alert.alert(t('thread.loadError'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    const unsub = subscribeToThread(threadId, () => {
      void refresh();
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [refresh, threadId, t]);

  const canAnswer = Boolean(thread?.can_answer);
  const isOpenPool = thread?.scope === 'independent' && !thread?.sheikh_id;

  const send = async () => {
    if (!draft.trim()) return;
    setBusy(true);
    try {
      await postMessage({
        threadId,
        body: draft.trim(),
        isAnswer: canAnswer && asAnswer,
      });
      setDraft('');
      setAsAnswer(false);
      await refresh();
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const handleClaim = async () => {
    setBusy(true);
    try {
      await claimThread(threadId);
      await refresh();
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const handleStatus = async (s: QaStatus) => {
    try {
      await setThreadStatus(threadId, s);
      await refresh();
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    }
  };

  const openPublish = () => {
    const lastAnswer = [...messages].reverse().find((m) => m.is_answer);
    setPubQ(thread?.title ?? '');
    setPubA(lastAnswer?.body ?? '');
    setPubMadhhab('');
    setPublishing(true);
  };

  const submitPublish = async () => {
    if (!pubQ.trim() || !pubA.trim()) return;
    setBusy(true);
    try {
      await publishAnswer({
        threadId,
        question: pubQ.trim(),
        answer: pubA.trim(),
        madhhab: pubMadhhab.trim() || null,
      });
      setPublishing(false);
      Alert.alert(t('publish.done'));
      await refresh();
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const handleReport = (targetId: string) => {
    Alert.prompt?.(
      t('report.title'),
      t('report.reasonPlaceholder'),
      async (reason?: string) => {
        if (!reason?.trim()) return;
        try {
          await reportContent({
            targetType: 'message',
            targetId,
            reason: reason.trim(),
          });
          Alert.alert(t('report.done'));
        } catch (e) {
          Alert.alert(String((e as Error)?.message ?? e));
        }
      },
    );
  };

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={theme.colors.brand} />
      </View>
    );
  }

  if (!thread) {
    return (
      <View style={{ padding: theme.spacing.xl }}>
        <Text variant="bodyMuted">{t('thread.loadError')}</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.md }}
      >
        <Stack gap="xs">
          <Text variant="headingSm">{thread.title}</Text>
          <Text variant="caption">{t(`status.${thread.status}` as const)}</Text>
        </Stack>

        {messages.length === 0 ? (
          <Text variant="bodyMuted">{t('thread.empty')}</Text>
        ) : (
          messages.map((m) => (
            <Card
              key={m.id}
              style={{
                backgroundColor: m.is_answer
                  ? theme.colors.brandSoft
                  : theme.colors.surface,
                borderColor: m.is_answer ? theme.colors.brand : theme.colors.border,
                borderWidth: 1,
              }}
            >
              <Stack gap="xs">
                <View
                  style={{ flexDirection: 'row', justifyContent: 'space-between' }}
                >
                  <Text variant="caption">
                    {m.is_mine
                      ? t('thread.you')
                      : m.sender_name ?? t('thread.anonymousAsker')}
                    {m.is_answer ? ` · ${t('thread.answeredBadge')}` : ''}
                  </Text>
                  <Text variant="caption">
                    {formatDateTime(m.created_at, i18n.language)}
                  </Text>
                </View>
                <Text>{m.body}</Text>
                {!m.is_mine ? (
                  <Pressable onPress={() => handleReport(m.id)}>
                    <Text variant="caption" style={{ color: theme.colors.danger }}>
                      {t('thread.report')}
                    </Text>
                  </Pressable>
                ) : null}
              </Stack>
            </Card>
          ))
        )}

        {publishing ? (
          <Card>
            <Stack gap="sm">
              <Text variant="headingSm">{t('publish.title')}</Text>
              <Text variant="caption">{t('publish.subtitle')}</Text>
              <Field
                label={t('publish.question')}
                value={pubQ}
                onChangeText={setPubQ}
                multiline
                theme={theme}
              />
              <Field
                label={t('publish.answer')}
                value={pubA}
                onChangeText={setPubA}
                multiline
                theme={theme}
              />
              <Field
                label={t('publish.madhhab')}
                value={pubMadhhab}
                onChangeText={setPubMadhhab}
                theme={theme}
              />
              <Text variant="caption">{t('publish.madhhabHint')}</Text>
              <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                <Button
                  label={busy ? t('publish.submitting') : t('publish.submit')}
                  onPress={submitPublish}
                  disabled={busy}
                />
                <Button
                  label={t('thread.reopen')}
                  variant="ghost"
                  onPress={() => setPublishing(false)}
                />
              </View>
            </Stack>
          </Card>
        ) : null}
      </ScrollView>

      <View
        style={{
          padding: theme.spacing.md,
          gap: theme.spacing.sm,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
        }}
      >
        {isOpenPool && canAnswer ? (
          <Button
            label={busy ? t('thread.claiming') : t('thread.claim')}
            variant="secondary"
            onPress={handleClaim}
            disabled={busy}
          />
        ) : null}

        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={canAnswer ? t('thread.writeAnswer') : t('thread.writeReply')}
          placeholderTextColor={theme.colors.textMuted}
          multiline
          style={{
            borderWidth: 1,
            borderColor: theme.colors.border,
            borderRadius: theme.radii.md,
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.sm,
            color: theme.colors.text,
            minHeight: 44,
            maxHeight: 120,
          }}
        />

        {canAnswer ? (
          <Pressable
            onPress={() => setAsAnswer((v) => !v)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.sm,
            }}
          >
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: theme.radii.sm,
                borderWidth: 1,
                borderColor: theme.colors.border,
                backgroundColor: asAnswer ? theme.colors.brand : 'transparent',
              }}
            />
            <Text variant="caption">{t('thread.markAsAnswer')}</Text>
          </Pressable>
        ) : null}

        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Button
              label={busy ? t('thread.sending') : t('thread.send')}
              onPress={send}
              disabled={busy || !draft.trim()}
            />
          </View>
          {canAnswer ? (
            <Button
              label={t('thread.publish')}
              variant="secondary"
              onPress={openPublish}
            />
          ) : null}
        </View>

        {canAnswer ? (
          <Pressable onPress={() => handleStatus('closed')}>
            <Text variant="caption" style={{ color: theme.colors.danger }}>
              {t('thread.close')}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  multiline,
  theme,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  multiline?: boolean;
  theme: ReturnType<typeof useUnistyles>['theme'];
}) {
  return (
    <Stack gap="xs">
      <Text variant="caption">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        placeholderTextColor={theme.colors.textMuted}
        style={{
          borderWidth: 1,
          borderColor: theme.colors.border,
          borderRadius: theme.radii.md,
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
          color: theme.colors.text,
          backgroundColor: theme.colors.surface,
          minHeight: multiline ? 72 : undefined,
        }}
      />
    </Stack>
  );
}
