import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Stack as NavStack, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import {
  type AppLocale,
  type QaScope,
  type QaSearchHit,
  askQuestion,
  searchKnowledge,
} from '@/lib/qa';

export default function AskScreen() {
  const params = useLocalSearchParams<{
    mosqueId?: string;
    scope?: string;
    sheikhId?: string;
  }>();
  const { t, i18n } = useTranslation('qa');
  const { theme } = useUnistyles();

  const scope: QaScope = params.scope === 'independent' ? 'independent' : 'mosque';
  const mosqueId = params.mosqueId ?? null;
  const sheikhId = params.sheikhId ?? null;
  const lang = ((i18n.language as AppLocale) || 'en') as AppLocale;

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [allowPublish, setAllowPublish] = useState(true);
  const [busy, setBusy] = useState(false);
  const [similar, setSimilar] = useState<QaSearchHit[]>([]);
  const [forced, setForced] = useState(false);

  useEffect(() => {
    const q = title.trim();
    if (q.length < 4) {
      setSimilar([]);
      return;
    }
    const handle = setTimeout(async () => {
      try {
        const hits = await searchKnowledge({ query: q, mosqueId, language: lang, limit: 3 });
        setSimilar(hits);
      } catch {
        // search is best-effort
      }
    }, 400);
    return () => clearTimeout(handle);
  }, [title, mosqueId, lang]);

  const submit = async () => {
    if (!title.trim() || !body.trim()) return;
    setBusy(true);
    try {
      const threadId = await askQuestion({
        scope,
        mosqueId,
        sheikhId,
        language: lang,
        title: title.trim(),
        body: body.trim(),
        visibility: allowPublish ? 'public_candidate' : 'private',
        anonymous,
      });
      router.replace({ pathname: '/qa/[threadId]', params: { threadId } });
    } catch (e) {
      const msg = String((e as Error)?.message ?? e);
      Alert.alert(msg.includes('quota') ? t('ask.quotaReached') : msg);
    } finally {
      setBusy(false);
    }
  };

  const showSimilar = similar.length > 0 && !forced;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('ask.title'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.lg }}>
        <Stack gap="md">
          <Field
            label={t('ask.questionTitle')}
            value={title}
            onChangeText={setTitle}
            placeholder={t('ask.questionTitlePlaceholder')}
            theme={theme}
          />

          {showSimilar ? (
            <Card>
              <Stack gap="sm">
                <Text variant="headingSm">{t('ask.similarTitle')}</Text>
                <Text variant="caption">{t('ask.similarSubtitle')}</Text>
                {similar.map((s) => (
                  <Pressable
                    key={s.id}
                    onPress={() =>
                      router.push({
                        pathname: '/mosque/[id]/questions',
                        params: { id: mosqueId ?? '' },
                      })
                    }
                  >
                    <Card>
                      <Stack gap="xs">
                        <Text variant="label">{s.question}</Text>
                        <Text variant="bodyMuted" numberOfLines={2}>
                          {s.answer}
                        </Text>
                      </Stack>
                    </Card>
                  </Pressable>
                ))}
                <Button
                  label={t('ask.askAnyway')}
                  variant="ghost"
                  onPress={() => setForced(true)}
                />
              </Stack>
            </Card>
          ) : null}

          <Field
            label={t('ask.questionBody')}
            value={body}
            onChangeText={setBody}
            placeholder={t('ask.questionBodyPlaceholder')}
            multiline
            theme={theme}
          />

          <Toggle
            label={t('ask.anonymous')}
            hint={t('ask.anonymousHint')}
            value={anonymous}
            onToggle={() => setAnonymous((v) => !v)}
            theme={theme}
          />
          <Card>
            <Toggle
              label={t('ask.visibilityPublic')}
              hint={t('ask.visibilityPublicNote')}
              value={allowPublish}
              onToggle={() => setAllowPublish((v) => !v)}
              theme={theme}
            />
          </Card>

          <Button
            label={busy ? t('ask.submitting') : t('ask.submit')}
            onPress={submit}
            disabled={busy || !title.trim() || !body.trim()}
          />
        </Stack>
      </ScrollView>
    </View>
  );
}

function Toggle({
  label,
  hint,
  value,
  onToggle,
  theme,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onToggle: () => void;
  theme: ReturnType<typeof useUnistyles>['theme'];
}) {
  return (
    <Pressable onPress={onToggle}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: theme.radii.sm,
            borderWidth: 1,
            borderColor: theme.colors.border,
            backgroundColor: value ? theme.colors.brand : 'transparent',
          }}
        />
        <Text>{label}</Text>
      </View>
      {hint ? (
        <Text variant="caption" style={{ marginLeft: 28 }}>
          {hint}
        </Text>
      ) : null}
    </Pressable>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  theme,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  theme: ReturnType<typeof useUnistyles>['theme'];
}) {
  return (
    <Stack gap="xs">
      <Text variant="caption">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textMuted}
        multiline={multiline}
        style={{
          borderWidth: 1,
          borderColor: theme.colors.border,
          borderRadius: theme.radii.md,
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
          color: theme.colors.text,
          backgroundColor: theme.colors.surface,
          minHeight: multiline ? 120 : undefined,
        }}
      />
    </Stack>
  );
}
