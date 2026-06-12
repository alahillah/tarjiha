import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Stack as NavStack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import {
  type Announcement,
  type NotifAudience,
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  subscribeToAnnouncements,
  updateAnnouncement,
} from '@/lib/announcements';
import {
  type MyPermissions,
  can,
  getMyMosquePermissions,
} from '@/lib/permissions';
import { ProGate } from '@/components/pro-gate';
import { formatDateTime } from '@/lib/datetime';

type Editor = {
  id?: string;
  title: string;
  body: string;
  expiresAt: string;
  audience: NotifAudience;
  pinned: boolean;
  push: boolean;
  // Full multilingual objects as loaded, so editing one language preserves the
  // others instead of wholesale-replacing the jsonb (data-loss fix).
  titleI18n: Record<string, string>;
  bodyI18n: Record<string, string>;
};

const EMPTY: Editor = {
  title: '',
  body: '',
  expiresAt: '',
  audience: 'all_members',
  pinned: false,
  push: true,
  titleI18n: {},
  bodyI18n: {},
};

const AUDIENCES: NotifAudience[] = ['all_members', 'admins'];

export default function AnnouncementsScreen() {
  const { id: mosqueId } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation('mosque');
  const { theme } = useUnistyles();

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<Announcement[]>([]);
  const [perms, setPerms] = useState<MyPermissions | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState(false);
  const [includeExpired, setIncludeExpired] = useState(false);

  const lang = (i18n.language as 'en' | 'ar' | 'ur') || 'en';

  const refresh = useCallback(async () => {
    if (!mosqueId) return;
    const [p, list] = await Promise.all([
      getMyMosquePermissions(mosqueId),
      listAnnouncements(mosqueId, includeExpired),
    ]);
    setPerms(p);
    setItems(list);
  }, [mosqueId, includeExpired]);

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
    if (!mosqueId) return;
    const unsubscribe = subscribeToAnnouncements(mosqueId, () => {
      refresh().catch(() => {});
    });
    return unsubscribe;
  }, [mosqueId, refresh]);

  const canWrite = can(perms, 'announcements.write');
  const canDelete = can(perms, 'announcements.delete');

  const openCreate = () => setEditor({ ...EMPTY });
  const openEdit = (a: Announcement) =>
    setEditor({
      id: a.id,
      title: (a.title as Record<string, string>)?.[lang] ?? '',
      body: (a.body as Record<string, string>)?.[lang] ?? '',
      expiresAt: a.expires_at ? toLocal(a.expires_at) : '',
      audience: a.audience,
      pinned: a.pinned,
      push: false,
      titleI18n: (a.title as Record<string, string>) ?? {},
      bodyI18n: (a.body as Record<string, string>) ?? {},
    });

  const handleSave = async () => {
    if (!editor || !mosqueId) return;
    if (!editor.title.trim()) {
      Alert.alert(t('announcements.requiredMissing'));
      return;
    }
    setBusy(true);
    try {
      const title = { ...editor.titleI18n, [lang]: editor.title.trim() };
      const bodyText = editor.body.trim();
      const body: Record<string, string> = { ...editor.bodyI18n };
      if (bodyText) body[lang] = bodyText;
      else delete body[lang];
      const expiresAt = editor.expiresAt ? new Date(editor.expiresAt).toISOString() : null;
      if (editor.id) {
        await updateAnnouncement({
          id: editor.id,
          title,
          body,
          expiresAt,
          audience: editor.audience,
          pinned: editor.pinned,
          push: editor.push,
        });
      } else {
        await createAnnouncement({
          mosqueId,
          title,
          body,
          expiresAt,
          audience: editor.audience,
          pinned: editor.pinned,
          push: editor.push,
        });
      }
      setEditor(null);
      await refresh();
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (a: Announcement) => {
    const ok = await confirm(t('announcements.deleteConfirm'), {
      cancel: t('common:actions.cancel'),
      confirm: t('common:actions.confirm'),
    });
    if (!ok) return;
    try {
      await deleteAnnouncement(a.id);
      await refresh();
    } catch (err) {
      Alert.alert(String((err as Error)?.message ?? err));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('announcements.title'), headerShown: true }} />
      <ProGate mosqueId={mosqueId} feature="announcements">
      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : (
          <Stack gap="lg">
            {canWrite && !editor ? (
              <Button label={t('announcements.create')} onPress={openCreate} />
            ) : null}

            {editor ? (
              <Card>
                <Stack gap="sm">
                  <Text variant="headingSm">
                    {editor.id ? t('announcements.edit') : t('announcements.create')}
                  </Text>
                  <Field label={t('announcements.fieldTitle')} value={editor.title}
                    onChangeText={(v) => setEditor({ ...editor, title: v })} theme={theme} />
                  <Field label={t('announcements.fieldBody')} value={editor.body} multiline
                    onChangeText={(v) => setEditor({ ...editor, body: v })} theme={theme} />
                  <Field label={t('announcements.fieldExpires')} value={editor.expiresAt}
                    placeholder="YYYY-MM-DDTHH:mm"
                    onChangeText={(v) => setEditor({ ...editor, expiresAt: v })} theme={theme} />
                  <Text variant="caption">{t('announcements.fieldAudience')}</Text>
                  <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                    {AUDIENCES.map((a) => (
                      <Pressable key={a} onPress={() => setEditor({ ...editor, audience: a })}
                        style={chip(theme, editor.audience === a)}>
                        <Text variant="label" style={{
                          color: editor.audience === a ? theme.colors.textOnBrand : theme.colors.text,
                        }}>{t(`announcements.audiences.${a}` as const)}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Toggle label={t('announcements.pinned')} value={editor.pinned}
                    onToggle={() => setEditor({ ...editor, pinned: !editor.pinned })} theme={theme} />
                  <Toggle label={t('announcements.sendPush')} value={editor.push}
                    onToggle={() => setEditor({ ...editor, push: !editor.push })} theme={theme} />
                  <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                    <Button label={busy ? '…' : t('announcements.save')} onPress={handleSave} disabled={busy} />
                    <Button label={t('announcements.cancel')} variant="ghost" onPress={() => setEditor(null)} />
                  </View>
                </Stack>
              </Card>
            ) : null}

            {canWrite ? (
              <Pressable onPress={() => setIncludeExpired((v) => !v)}>
                <Text variant="caption">
                  {includeExpired ? t('announcements.hideExpired') : t('announcements.showExpired')}
                </Text>
              </Pressable>
            ) : null}

            {items.length === 0 ? (
              <Text variant="bodyMuted">{t('announcements.empty')}</Text>
            ) : (
              items.map((a) => (
                <Card key={a.id}>
                  <Stack gap="xs">
                    <Text variant="headingSm">
                      {a.pinned ? '📌 ' : ''}
                      {(a.title as Record<string, string>)?.[lang] ??
                        (a.title as Record<string, string>)?.en ?? ''}
                    </Text>
                    <Text variant="caption">{formatDateTime(a.publish_at, i18n.language)}</Text>
                    {(a.body as Record<string, string>)?.[lang] ? (
                      <Text>{(a.body as Record<string, string>)[lang]}</Text>
                    ) : null}
                    {(canWrite || canDelete) ? (
                      <View style={{ flexDirection: 'row', gap: theme.spacing.md, marginTop: theme.spacing.xs }}>
                        {canWrite ? (
                          <Pressable onPress={() => openEdit(a)}>
                            <Text variant="caption">{t('announcements.edit')}</Text>
                          </Pressable>
                        ) : null}
                        {canDelete ? (
                          <Pressable onPress={() => handleDelete(a)}>
                            <Text variant="caption" style={{ color: theme.colors.danger }}>
                              {t('announcements.delete')}
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    ) : null}
                  </Stack>
                </Card>
              ))
            )}
          </Stack>
        )}
      </ScrollView>
      </ProGate>
    </View>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  theme: ReturnType<typeof useUnistyles>['theme'];
}) {
  const { theme, label, value, onChangeText, placeholder, multiline } = props;
  return (
    <Stack gap="xs">
      <Text variant="caption">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textMuted}
        multiline={multiline}
        autoCapitalize="none"
        style={{
          borderWidth: 1,
          borderColor: theme.colors.border,
          borderRadius: theme.radii.md,
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
          color: theme.colors.text,
          backgroundColor: theme.colors.surface,
          minHeight: multiline ? 96 : undefined,
        }}
      />
    </Stack>
  );
}

function Toggle({ label, value, onToggle, theme }: {
  label: string; value: boolean; onToggle: () => void;
  theme: ReturnType<typeof useUnistyles>['theme'];
}) {
  return (
    <Pressable onPress={onToggle}
      style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.sm }}>
      <View style={{
        width: 20, height: 20, borderRadius: theme.radii.sm,
        borderWidth: 1, borderColor: theme.colors.border,
        backgroundColor: value ? theme.colors.brand : 'transparent',
      }} />
      <Text>{label}</Text>
    </Pressable>
  );
}

function chip(theme: ReturnType<typeof useUnistyles>['theme'], active: boolean) {
  return {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: active ? theme.colors.brand : theme.colors.border,
    backgroundColor: active ? theme.colors.brand : 'transparent',
  } as const;
}

function toLocal(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function confirm(
  message: string,
  labels: { cancel: string; confirm: string },
): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(message, undefined, [
      { text: labels.cancel, style: 'cancel', onPress: () => resolve(false) },
      { text: labels.confirm, style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}
