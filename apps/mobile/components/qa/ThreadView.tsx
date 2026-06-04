import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  type AlertButton,
  FlatList,
  I18nManager,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Stack as NavStack } from 'expo-router';
import { useHeaderHeight } from '@react-navigation/elements';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Stack, Text } from '@tarjiha/ui';

import {
  type QaAttachment,
  type QaMessage,
  type QaStatus,
  type QaThreadDetail,
  claimThread,
  getThread,
  listThreadMessages,
  markThreadRead,
  postMessage,
  publishAnswer,
  reportContent,
  setThreadStatus,
  subscribeToThread,
  uploadQaAttachment,
} from '@/lib/qa';
import { formatDate, formatDateTime } from '@/lib/datetime';

import { AttachmentView } from './AttachmentView';

function timeOnly(iso: string, locale: string): string {
  return formatDateTime(iso, locale, { hour: '2-digit', minute: '2-digit' });
}

function dayKey(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}

function initials(source: string): string {
  const parts = source.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '…';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

type Row =
  | { kind: 'date'; id: string; label: string }
  | { kind: 'msg'; id: string; m: QaMessage; showName: boolean };

export function QaThreadView({ threadId }: { threadId: string }) {
  const { t, i18n } = useTranslation('qa');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();

  const [loading, setLoading] = useState(true);
  const [thread, setThread] = useState<QaThreadDetail | null>(null);
  const [messages, setMessages] = useState<QaMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [asAnswer, setAsAnswer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pending, setPending] = useState<QaAttachment[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [pubQ, setPubQ] = useState('');
  const [pubA, setPubA] = useState('');
  const [pubMadhhab, setPubMadhhab] = useState('');
  const [pubFromVoice, setPubFromVoice] = useState(false);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recState = useAudioRecorderState(recorder);

  const refresh = useCallback(async () => {
    const [th, msgs] = await Promise.all([getThread(threadId), listThreadMessages(threadId)]);
    setThread(th);
    setMessages(msgs);
    void markThreadRead(threadId).catch(() => {});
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

  // Read receipt: the id of my latest non-system message, and whether the
  // counterpart's read watermark has reached it.
  const myLastMessageId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.is_mine && !m.is_system) return m.id;
    }
    return null;
  }, [messages]);

  const lastReadByCounterpart = useMemo(() => {
    const at = thread?.counterpart_read_at;
    if (!at || !myLastMessageId) return false;
    const last = messages.find((m) => m.id === myLastMessageId);
    if (!last) return false;
    return new Date(at).getTime() >= new Date(last.created_at).getTime();
  }, [thread?.counterpart_read_at, myLastMessageId, messages]);

  // Who the current user is talking to — used for the chat header. Prefer the
  // most recent inbound sender name; otherwise fall back to a sensible label
  // (the asker is anonymous to the answerer; the answerer is "a sheikh/imam").
  const counterpartName = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (!m.is_mine && !m.is_system && m.sender_name) return m.sender_name;
    }
    if (!thread) return t('title');
    if (thread.can_answer) return t('thread.anonymousAsker');
    return t(`scope.${thread.scope}` as const);
  }, [messages, thread, t]);

  const statusLabel = thread ? t(`status.${thread.status}` as const) : '';

  // Build display rows (chronological) with date separators + name grouping,
  // then reverse for the inverted FlatList (index 0 = newest at the bottom).
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    let lastDay: string | null = null;
    let lastKey: string | null = null;
    for (const m of messages) {
      const day = dayKey(m.created_at);
      if (day !== lastDay) {
        out.push({
          kind: 'date',
          id: `date-${day}`,
          label: formatDate(m.created_at, i18n.language, {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
        });
        lastDay = day;
        lastKey = null;
      }
      const key = m.is_mine ? 'me' : (m.sender_id ?? m.sender_name ?? 'anon');
      const showName = !m.is_mine && !m.is_system && key !== lastKey;
      out.push({ kind: 'msg', id: m.id, m, showName });
      lastKey = m.is_system ? null : key;
    }
    return out.reverse();
  }, [messages, i18n.language]);

  const queueAttachment = async (a: {
    uri: string;
    type: QaAttachment['type'];
    mime: string;
    name?: string;
    size?: number;
    duration?: number;
    width?: number;
    height?: number;
  }) => {
    setUploading(true);
    try {
      const att = await uploadQaAttachment({ threadId, ...a });
      setPending((p) => [...p, att]);
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setUploading(false);
    }
  };

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t('thread.mediaDenied'));
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (res.canceled) return;
    const a = res.assets[0];
    await queueAttachment({
      uri: a.uri,
      type: 'image',
      mime: a.mimeType ?? 'image/jpeg',
      name: a.fileName ?? undefined,
      size: a.fileSize ?? undefined,
      width: a.width,
      height: a.height,
    });
  };

  const pickFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
    });
    if (res.canceled) return;
    const a = res.assets[0];
    await queueAttachment({
      uri: a.uri,
      type: 'file',
      mime: a.mimeType ?? 'application/octet-stream',
      name: a.name,
      size: a.size ?? undefined,
    });
  };

  const startRecording = async () => {
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t('thread.micDenied'));
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    }
  };

  const stopRecording = async (discard: boolean) => {
    const duration = recState.durationMillis / 1000;
    try {
      await recorder.stop();
    } catch {
      /* ignore */
    }
    const uri = recorder.uri;
    if (discard || !uri || duration < 0.5) return;
    await queueAttachment({
      uri,
      type: 'audio',
      mime: 'audio/m4a',
      duration,
    });
  };

  const send = async () => {
    if (!draft.trim() && pending.length === 0) return;
    setBusy(true);
    try {
      await postMessage({
        threadId,
        body: draft.trim(),
        attachments: pending,
        isAnswer: canAnswer && asAnswer,
      });
      setDraft('');
      setPending([]);
      setAsAnswer(false);
      await refresh();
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
    // Voice answers have no body — fall back to the auto-transcript so a spoken
    // answer is publishable as (Sheikh-reviewed) text instead of opening blank.
    const typed = lastAnswer?.body?.trim() ?? '';
    const spoken = lastAnswer?.transcript?.trim() ?? '';
    setPubQ(thread?.title ?? '');
    setPubA(typed || spoken);
    setPubFromVoice(!typed && spoken.length > 0);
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

  // Thread-level actions live in a header overflow menu (answerers only), so the
  // composer stays focused on writing a message.
  const showThreadMenu = () => {
    if (!thread) return;
    const closed = thread.status === 'closed';
    const actions: AlertButton[] = [];
    // Only offer "Publish" when the asker consented (not a private thread). The
    // server enforces this too (qa_publish), so this just avoids a confusing error.
    if (thread.visibility !== 'private') {
      actions.push({ text: t('thread.publish'), onPress: openPublish });
    }
    actions.push({
      text: closed ? t('thread.reopen') : t('thread.close'),
      style: closed ? 'default' : 'destructive',
      onPress: () => handleStatus(closed ? 'in_progress' : 'closed'),
    });
    actions.push({ text: t('thread.cancel'), style: 'cancel' });
    Alert.alert(thread.title, undefined, actions);
  };

  const handleReport = (targetId: string) => {
    const submit = async (reason: string) => {
      const trimmed = reason.trim();
      if (!trimmed) return;
      try {
        await reportContent({ targetType: 'message', targetId, reason: trimmed });
        Alert.alert(t('report.done'));
      } catch (e) {
        Alert.alert(String((e as Error)?.message ?? e));
      }
    };
    // Alert.prompt is iOS-only; fall back to a confirm + generic reason elsewhere.
    if (Platform.OS === 'ios' && Alert.prompt) {
      Alert.prompt(t('report.title'), t('report.reasonPlaceholder'), (r?: string) =>
        submit(r ?? ''),
      );
    } else {
      Alert.alert(t('report.title'), t('report.reasonPlaceholder'), [
        { text: t('thread.cancel'), style: 'cancel' },
        {
          text: t('report.submit'),
          style: 'destructive',
          onPress: () => submit(t('report.genericReason')),
        },
      ]);
    }
  };

  const renderRow = useCallback(
    ({ item }: { item: Row }) => {
      if (item.kind === 'date') {
        return (
          <View style={{ alignItems: 'center', marginVertical: theme.spacing.sm }}>
            <View
              style={{
                paddingHorizontal: theme.spacing.md,
                paddingVertical: 4,
                borderRadius: theme.radii.xl,
                backgroundColor: theme.colors.surfaceMuted,
              }}
            >
              <Text variant="caption">{item.label}</Text>
            </View>
          </View>
        );
      }
      return (
        <MessageBubble
          m={item.m}
          showName={item.showName}
          onReport={handleReport}
          receipt={item.m.id === myLastMessageId ? (lastReadByCounterpart ? 'read' : 'sent') : null}
        />
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme, myLastMessageId, lastReadByCounterpart],
  );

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
      <NavStack.Screen
        options={{
          headerTitleAlign: 'left',
          headerTitle: () => (
            <ChatHeaderTitle name={counterpartName} subtitle={statusLabel} theme={theme} />
          ),
          headerRight: canAnswer
            ? () => (
                <Pressable onPress={showThreadMenu} hitSlop={8}>
                  <MaterialIcons name="more-vert" size={24} color={theme.colors.text} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={headerHeight}
      >
        <FlatList
          data={rows}
          keyExtractor={(r) => r.id}
          renderItem={renderRow}
          inverted
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingTop: theme.spacing.lg,
            paddingBottom: theme.spacing.sm,
            gap: theme.spacing.xs,
          }}
          ListFooterComponent={
            <ConversationStart thread={thread} theme={theme} t={t} locale={i18n.language} />
          }
          ListEmptyComponent={
            <Text variant="bodyMuted" style={{ textAlign: 'center' }}>
              {t('thread.empty')}
            </Text>
          }
          keyboardShouldPersistTaps="handled"
          initialNumToRender={20}
          maxToRenderPerBatch={20}
          windowSize={11}
        />

        {publishing ? (
          <View
            style={{
              paddingHorizontal: theme.spacing.md,
              paddingTop: theme.spacing.md,
              paddingBottom: insets.bottom + theme.spacing.md,
              borderTopWidth: 1,
              borderTopColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
            }}
          >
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
              {pubFromVoice ? (
                <Text variant="caption" style={{ color: theme.colors.brandStrong }}>
                  {t('publish.reviewVoiceHint')}
                </Text>
              ) : null}
              <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                <Button
                  label={busy ? t('publish.submitting') : t('publish.submit')}
                  onPress={submitPublish}
                  disabled={busy}
                />
                <Button
                  label={t('thread.cancel')}
                  variant="ghost"
                  onPress={() => setPublishing(false)}
                />
              </View>
            </Stack>
          </View>
        ) : (
          <Composer
            theme={theme}
            t={t}
            draft={draft}
            setDraft={setDraft}
            pending={pending}
            removePending={(idx) => setPending((p) => p.filter((_, i) => i !== idx))}
            uploading={uploading}
            busy={busy}
            recording={recState.isRecording}
            recDuration={recState.durationMillis / 1000}
            onStartRecording={startRecording}
            onStopRecording={() => stopRecording(false)}
            onCancelRecording={() => stopRecording(true)}
            onPickImage={pickImage}
            onPickFile={pickFile}
            onSend={send}
            canAnswer={canAnswer}
            asAnswer={asAnswer}
            toggleAsAnswer={() => setAsAnswer((v) => !v)}
            isOpenPool={Boolean(isOpenPool)}
            onClaim={handleClaim}
          />
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

function MessageBubble({
  m,
  showName,
  onReport,
  receipt,
}: {
  m: QaMessage;
  showName: boolean;
  onReport: (id: string) => void;
  receipt?: 'read' | 'sent' | null;
}) {
  const { t, i18n } = useTranslation('qa');
  const { theme } = useUnistyles();
  const attachments = (m.attachments as unknown as QaAttachment[]) ?? [];

  if (m.is_system) {
    return (
      <View style={{ alignItems: 'center', marginVertical: theme.spacing.xs }}>
        <View
          style={{
            paddingHorizontal: theme.spacing.md,
            paddingVertical: 4,
            borderRadius: theme.radii.xl,
            backgroundColor: theme.colors.surfaceMuted,
            maxWidth: '85%',
          }}
        >
          <Text variant="caption" style={{ textAlign: 'center' }}>
            {m.body}
          </Text>
        </View>
      </View>
    );
  }

  const mine = m.is_mine;
  const bubbleBg = m.is_answer
    ? theme.colors.brandSoft
    : mine
      ? theme.colors.brand
      : theme.colors.surface;
  const textColor = mine && !m.is_answer ? theme.colors.surface : theme.colors.text;
  const metaColor = mine && !m.is_answer ? theme.colors.surface : theme.colors.textMuted;
  // Received/answer bubbles get a hairline border so they read against the
  // near-white chat background; the user's own brand-coloured bubble doesn't.
  const borderWidth = m.is_answer ? 1 : mine ? 0 : StyleSheet.hairlineWidth;
  const borderColor = m.is_answer ? theme.colors.brand : theme.colors.border;

  // Long-press a bubble for contextual actions (copy / report) instead of
  // hanging a permanent "Report" link off every incoming message.
  const onLongPress = () => {
    const options: {
      text: string;
      style?: 'cancel' | 'destructive' | 'default';
      onPress?: () => void;
    }[] = [];
    if (m.body) {
      options.push({
        text: t('thread.copy'),
        onPress: () => void Clipboard.setStringAsync(m.body),
      });
    }
    if (!mine) {
      options.push({
        text: t('thread.report'),
        style: 'destructive',
        onPress: () => onReport(m.id),
      });
    }
    if (options.length === 0) return;
    options.push({ text: t('thread.cancel'), style: 'cancel' });
    Alert.alert('', undefined, options);
  };

  return (
    <View
      style={{
        alignSelf: mine ? 'flex-end' : 'flex-start',
        maxWidth: '82%',
        marginVertical: 2,
      }}
    >
      {showName ? (
        <Text
          variant="caption"
          style={{
            marginBottom: 2,
            marginHorizontal: theme.spacing.sm,
            color: theme.colors.brandStrong,
          }}
        >
          {m.sender_name ?? t('thread.anonymousAsker')}
        </Text>
      ) : null}
      <Pressable
        onLongPress={onLongPress}
        delayLongPress={250}
        style={{
          backgroundColor: bubbleBg,
          borderRadius: theme.radii.lg,
          borderWidth,
          borderColor,
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
          gap: theme.spacing.xs,
        }}
      >
        {m.is_answer ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <MaterialIcons name="verified" size={14} color={theme.colors.brandStrong} />
            <Text variant="caption" style={{ color: theme.colors.brandStrong }}>
              {t('thread.answeredBadge')}
            </Text>
          </View>
        ) : null}

        {attachments.map((a, idx) => (
          <AttachmentView key={`${m.id}-${idx}`} attachment={a} mine={mine && !m.is_answer} />
        ))}

        {attachments.some((a) => a.type === 'audio') &&
        (m.transcript || m.transcript_status === 'pending') ? (
          <View style={{ gap: 2 }}>
            <Text variant="caption" style={{ color: metaColor }}>
              {m.transcript ? t('thread.transcript') : t('thread.transcribing')}
            </Text>
            {m.transcript ? (
              <Text style={{ color: textColor, fontStyle: 'italic' }}>{m.transcript}</Text>
            ) : null}
          </View>
        ) : null}

        {m.body ? <Text style={{ color: textColor }}>{m.body}</Text> : null}

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 4,
          }}
        >
          <Text variant="caption" style={{ color: metaColor }}>
            {timeOnly(m.created_at, i18n.language)}
          </Text>
          {receipt ? (
            <MaterialIcons
              name={receipt === 'read' ? 'done-all' : 'done'}
              size={15}
              color={
                receipt === 'read'
                  ? mine && !m.is_answer
                    ? theme.colors.surface
                    : theme.colors.brandStrong
                  : metaColor
              }
            />
          ) : null}
        </View>
      </Pressable>
    </View>
  );
}

type ComposerProps = {
  theme: ReturnType<typeof useUnistyles>['theme'];
  t: (k: string) => string;
  draft: string;
  setDraft: (v: string) => void;
  pending: QaAttachment[];
  removePending: (idx: number) => void;
  uploading: boolean;
  busy: boolean;
  recording: boolean;
  recDuration: number;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onCancelRecording: () => void;
  onPickImage: () => void;
  onPickFile: () => void;
  onSend: () => void;
  canAnswer: boolean;
  asAnswer: boolean;
  toggleAsAnswer: () => void;
  isOpenPool: boolean;
  onClaim: () => void;
};

function Composer(props: ComposerProps) {
  const {
    theme,
    t,
    draft,
    setDraft,
    pending,
    removePending,
    uploading,
    busy,
    recording,
    recDuration,
    onStartRecording,
    onStopRecording,
    onCancelRecording,
    onPickImage,
    onPickFile,
    onSend,
    canAnswer,
    asAnswer,
    toggleAsAnswer,
    isOpenPool,
    onClaim,
  } = props;

  const insets = useSafeAreaInsets();
  const canSend = (draft.trim().length > 0 || pending.length > 0) && !busy;

  const mm = Math.floor(recDuration / 60);
  const ss = Math.floor(recDuration % 60)
    .toString()
    .padStart(2, '0');

  return (
    <View
      style={{
        paddingHorizontal: theme.spacing.md,
        paddingTop: theme.spacing.md,
        paddingBottom: Math.max(theme.spacing.md, insets.bottom),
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
          onPress={onClaim}
          disabled={busy}
        />
      ) : null}

      {pending.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {pending.map((a, idx) => (
            <View
              key={`${a.path}-${idx}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: theme.spacing.sm,
                paddingVertical: 4,
                borderRadius: theme.radii.md,
                backgroundColor: theme.colors.surfaceMuted,
              }}
            >
              <MaterialIcons
                name={
                  a.type === 'image' ? 'image' : a.type === 'audio' ? 'mic' : 'insert-drive-file'
                }
                size={16}
                color={theme.colors.textMuted}
              />
              <Text variant="caption">{a.name ?? t(`thread.attach.${a.type}`)}</Text>
              <Pressable onPress={() => removePending(idx)} hitSlop={8}>
                <MaterialIcons name="close" size={16} color={theme.colors.danger} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {recording ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.md,
          }}
        >
          <Pressable onPress={onCancelRecording} hitSlop={8}>
            <MaterialIcons name="delete" size={26} color={theme.colors.danger} />
          </Pressable>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.sm,
              flex: 1,
            }}
          >
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: theme.colors.danger,
              }}
            />
            <Text>{`${mm}:${ss}`}</Text>
            <Text variant="caption" style={{ color: theme.colors.textMuted }}>
              {t('thread.recording')}
            </Text>
          </View>
          <Pressable onPress={onStopRecording} hitSlop={8}>
            <MaterialIcons name="check-circle" size={30} color={theme.colors.brand} />
          </Pressable>
        </View>
      ) : (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: theme.spacing.sm,
          }}
        >
          <Pressable onPress={onPickImage} hitSlop={8} disabled={uploading}>
            <MaterialIcons name="image" size={26} color={theme.colors.brand} />
          </Pressable>
          <Pressable onPress={onPickFile} hitSlop={8} disabled={uploading}>
            <MaterialIcons name="attach-file" size={26} color={theme.colors.brand} />
          </Pressable>

          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={canAnswer ? t('thread.writeAnswer') : t('thread.writeReply')}
            placeholderTextColor={theme.colors.textMuted}
            multiline
            style={{
              flex: 1,
              borderWidth: 1,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.lg,
              paddingHorizontal: theme.spacing.md,
              paddingVertical: theme.spacing.sm,
              color: theme.colors.text,
              minHeight: 44,
              maxHeight: 120,
              textAlign: I18nManager.isRTL ? 'right' : 'left',
            }}
          />

          {uploading ? (
            <ActivityIndicator color={theme.colors.brand} />
          ) : canSend ? (
            <Pressable onPress={onSend} hitSlop={8}>
              <MaterialIcons name="send" size={28} color={theme.colors.brand} />
            </Pressable>
          ) : (
            <Pressable onPress={onStartRecording} hitSlop={8}>
              <MaterialIcons name="mic" size={28} color={theme.colors.brand} />
            </Pressable>
          )}
        </View>
      )}

      {canAnswer ? (
        <Pressable
          onPress={toggleAsAnswer}
          hitSlop={6}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            alignSelf: 'flex-start',
            gap: theme.spacing.sm,
          }}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: theme.radii.sm,
              borderWidth: 1.5,
              borderColor: asAnswer ? theme.colors.brand : theme.colors.borderStrong,
              backgroundColor: asAnswer ? theme.colors.brand : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {asAnswer ? (
              <MaterialIcons name="check" size={16} color={theme.colors.surface} />
            ) : null}
          </View>
          <Text
            variant="caption"
            style={{
              color: asAnswer ? theme.colors.brandStrong : theme.colors.textMuted,
              fontWeight: asAnswer ? '700' : undefined,
            }}
          >
            {t('thread.markAsAnswer')}
          </Text>
        </Pressable>
      ) : null}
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

/** Native-header title: avatar + who you're talking to + status subtitle. */
function ChatHeaderTitle({
  name,
  subtitle,
  theme,
}: {
  name: string;
  subtitle: string;
  theme: ReturnType<typeof useUnistyles>['theme'];
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        maxWidth: 220,
      }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: theme.colors.brandSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text variant="caption" style={{ color: theme.colors.brandStrong, fontWeight: '700' }}>
          {initials(name)}
        </Text>
      </View>
      <View style={{ flexShrink: 1 }}>
        <Text variant="label" numberOfLines={1} style={{ fontWeight: '700' }}>
          {name}
        </Text>
        {subtitle ? (
          <Text variant="caption" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

// Statuses that read as "resolved" get the brand-coloured pill; the rest are neutral.
const BRAND_STATUSES = new Set(['answered', 'resolved_by_kb']);

function StatusPill({
  status,
  label,
  theme,
}: {
  status: string;
  label: string;
  theme: ReturnType<typeof useUnistyles>['theme'];
}) {
  const brand = BRAND_STATUSES.has(status);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: theme.spacing.md,
        paddingVertical: 4,
        borderRadius: theme.radii.pill,
        backgroundColor: brand ? theme.colors.brandSoft : theme.colors.surfaceMuted,
      }}
    >
      {brand ? (
        <MaterialIcons name="check-circle" size={13} color={theme.colors.brandStrong} />
      ) : null}
      <Text
        variant="caption"
        style={{ color: brand ? theme.colors.brandStrong : theme.colors.textMuted }}
      >
        {label}
      </Text>
    </View>
  );
}

/** The pinned "subject" header at the very top of the conversation. */
function ConversationStart({
  thread,
  theme,
  t,
  locale,
}: {
  thread: QaThreadDetail;
  theme: ReturnType<typeof useUnistyles>['theme'];
  t: (k: string) => string;
  locale: string;
}) {
  const created = formatDate(thread.created_at, locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return (
    <View
      style={{
        alignItems: 'center',
        gap: theme.spacing.sm,
        paddingTop: theme.spacing.xs,
        paddingBottom: theme.spacing.lg,
      }}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: theme.colors.brandSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MaterialIcons name="forum" size={26} color={theme.colors.brandStrong} />
      </View>
      <Text variant="caption" style={{ color: theme.colors.textMuted }}>
        {t(`scope.${thread.scope}`)}
      </Text>
      <Text variant="headingSm" style={{ textAlign: 'center' }}>
        {thread.title}
      </Text>
      <StatusPill status={thread.status} label={t(`status.${thread.status}`)} theme={theme} />
      <Text variant="caption" style={{ color: theme.colors.textMuted }}>
        {created}
      </Text>
    </View>
  );
}
