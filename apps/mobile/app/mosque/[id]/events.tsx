import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Stack as NavStack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import {
  type EventListItem,
  type EventRsvpStatus,
  createEvent,
  deleteEvent,
  listMosqueEvents,
  rsvpEvent,
  updateEvent,
} from '@/lib/events';
import {
  type MyPermissions,
  can,
  getMyMosquePermissions,
} from '@/lib/permissions';
import { ProGate } from '@/components/pro-gate';
import { formatDateTime } from '@/lib/datetime';

type EditorState = {
  id?: string;
  title: string;
  description: string;
  startAt: string; // ISO local "YYYY-MM-DDTHH:mm"
  endAt: string;
  location: string;
  rsvpRequired: boolean;
  capacity: string;
  // Full multilingual objects as loaded, so editing one language preserves the
  // others instead of wholesale-replacing the jsonb (data-loss fix).
  titleI18n: Record<string, string>;
  descriptionI18n: Record<string, string>;
};

const EMPTY: EditorState = {
  title: '',
  description: '',
  startAt: '',
  endAt: '',
  location: '',
  rsvpRequired: false,
  capacity: '',
  titleI18n: {},
  descriptionI18n: {},
};

export default function EventsScreen() {
  const { id: mosqueId } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation('mosque');
  const { theme } = useUnistyles();

  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<EventListItem[]>([]);
  const [perms, setPerms] = useState<MyPermissions | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [busy, setBusy] = useState(false);
  const [includePast, setIncludePast] = useState(false);

  const lang = (i18n.language as 'en' | 'ar' | 'ur') || 'en';

  const refresh = useCallback(async () => {
    if (!mosqueId) return;
    const [p, list] = await Promise.all([
      getMyMosquePermissions(mosqueId),
      listMosqueEvents(mosqueId, includePast),
    ]);
    setPerms(p);
    setEvents(list);
  }, [mosqueId, includePast]);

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

  const canWrite = can(perms, 'events.write');
  const canDelete = can(perms, 'events.delete');

  const openCreate = () => setEditor({ ...EMPTY });

  const openEdit = (e: EventListItem) =>
    setEditor({
      id: e.id,
      title: (e.title as Record<string, string>)?.[lang] ?? '',
      description: (e.description as Record<string, string>)?.[lang] ?? '',
      startAt: toLocalInput(e.start_at),
      endAt: e.end_at ? toLocalInput(e.end_at) : '',
      location: e.location ?? '',
      rsvpRequired: e.rsvp_required,
      capacity: e.capacity != null ? String(e.capacity) : '',
      titleI18n: (e.title as Record<string, string>) ?? {},
      descriptionI18n: (e.description as Record<string, string>) ?? {},
    });

  const handleSave = async () => {
    if (!editor || !mosqueId) return;
    if (!editor.title.trim() || !editor.startAt) {
      Alert.alert(t('events.requiredMissing'));
      return;
    }
    setBusy(true);
    try {
      const startIso = new Date(editor.startAt).toISOString();
      const endIso = editor.endAt ? new Date(editor.endAt).toISOString() : null;
      const titleJson = { ...editor.titleI18n, [lang]: editor.title.trim() };
      const descText = editor.description.trim();
      const descJson: Record<string, string> = { ...editor.descriptionI18n };
      if (descText) descJson[lang] = descText;
      else delete descJson[lang];
      const cap = editor.capacity ? Math.max(1, parseInt(editor.capacity, 10)) : null;
      if (editor.id) {
        await updateEvent({
          eventId: editor.id,
          title: titleJson,
          description: descJson,
          startAt: startIso,
          endAt: endIso,
          location: editor.location || null,
          rsvpRequired: editor.rsvpRequired,
          capacity: cap,
        });
      } else {
        await createEvent({
          mosqueId,
          title: titleJson,
          description: descJson,
          startAt: startIso,
          endAt: endIso,
          location: editor.location || null,
          rsvpRequired: editor.rsvpRequired,
          capacity: cap,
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

  const handleDelete = async (e: EventListItem) => {
    const ok = await confirm(t('events.deleteConfirm'), {
      cancel: t('common:actions.cancel'),
      confirm: t('common:actions.confirm'),
    });
    if (!ok) return;
    try {
      await deleteEvent(e.id);
      await refresh();
    } catch (err) {
      Alert.alert(String((err as Error)?.message ?? err));
    }
  };

  const handleRsvp = async (e: EventListItem, status: EventRsvpStatus) => {
    try {
      await rsvpEvent(e.id, status);
      await refresh();
    } catch (err) {
      Alert.alert(String((err as Error)?.message ?? err));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('events.title'), headerShown: true }} />
      <ProGate mosqueId={mosqueId} feature="events">
      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : (
          <Stack gap="lg">
            {canWrite && !editor ? (
              <Button label={t('events.create')} onPress={openCreate} />
            ) : null}

            {editor ? (
              <Card>
                <Stack gap="sm">
                  <Text variant="headingSm">
                    {editor.id ? t('events.edit') : t('events.create')}
                  </Text>
                  <Field label={t('events.fieldTitle')} value={editor.title}
                    onChangeText={(v) => setEditor({ ...editor, title: v })} theme={theme} />
                  <Field label={t('events.fieldDescription')} value={editor.description}
                    onChangeText={(v) => setEditor({ ...editor, description: v })} multiline theme={theme} />
                  <Field label={t('events.fieldStart')} value={editor.startAt}
                    placeholder="YYYY-MM-DDTHH:mm"
                    onChangeText={(v) => setEditor({ ...editor, startAt: v })} theme={theme} />
                  <Field label={t('events.fieldEnd')} value={editor.endAt}
                    placeholder="YYYY-MM-DDTHH:mm"
                    onChangeText={(v) => setEditor({ ...editor, endAt: v })} theme={theme} />
                  <Field label={t('events.fieldLocation')} value={editor.location}
                    onChangeText={(v) => setEditor({ ...editor, location: v })} theme={theme} />
                  <Field label={t('events.fieldCapacity')} value={editor.capacity}
                    keyboardType="number-pad"
                    onChangeText={(v) => setEditor({ ...editor, capacity: v.replace(/[^0-9]/g, '') })} theme={theme} />
                  <Pressable
                    onPress={() => setEditor({ ...editor, rsvpRequired: !editor.rsvpRequired })}
                    style={{
                      flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm,
                      paddingVertical: theme.spacing.sm,
                    }}
                  >
                    <View style={{
                      width: 20, height: 20, borderRadius: theme.radii.sm,
                      borderWidth: 1, borderColor: theme.colors.border,
                      backgroundColor: editor.rsvpRequired ? theme.colors.brand : 'transparent',
                    }} />
                    <Text>{t('events.rsvpRequired')}</Text>
                  </Pressable>
                  <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                    <Button label={busy ? '…' : t('events.save')} onPress={handleSave} disabled={busy} />
                    <Button label={t('events.cancel')} variant="ghost" onPress={() => setEditor(null)} />
                  </View>
                </Stack>
              </Card>
            ) : null}

            <Pressable onPress={() => setIncludePast((v) => !v)}>
              <Text variant="caption">
                {includePast ? t('events.hidePast') : t('events.showPast')}
              </Text>
            </Pressable>

            {events.length === 0 ? (
              <Text variant="bodyMuted">{t('events.empty')}</Text>
            ) : (
              events.map((e) => (
                <Card key={e.id}>
                  <Stack gap="xs">
                    <Text variant="headingSm">
                      {(e.title as Record<string, string>)?.[lang] ??
                        (e.title as Record<string, string>)?.en ?? ''}
                    </Text>
                    <Text variant="caption">
                      {formatDateTime(e.start_at, i18n.language)}
                      {e.end_at ? ` — ${formatDateTime(e.end_at, i18n.language)}` : ''}
                    </Text>
                    {e.location ? <Text variant="bodyMuted">{e.location}</Text> : null}
                    {(e.description as Record<string, string>)?.[lang] ? (
                      <Text>{(e.description as Record<string, string>)[lang]}</Text>
                    ) : null}
                    {e.rsvp_required ? (
                      <Text variant="caption">
                        {t('events.going')}: {Number(e.going_count)}
                        {e.capacity != null ? ` / ${e.capacity}` : ''}
                      </Text>
                    ) : null}

                    {e.rsvp_required ? (
                      <View style={{ flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.xs }}>
                        {(['going', 'maybe', 'declined'] as EventRsvpStatus[]).map((s) => (
                          <Pressable
                            key={s}
                            onPress={() => handleRsvp(e, s)}
                            style={{
                              paddingHorizontal: theme.spacing.md,
                              paddingVertical: theme.spacing.sm,
                              borderRadius: theme.radii.md,
                              borderWidth: 1,
                              borderColor: e.my_rsvp === s ? theme.colors.brand : theme.colors.border,
                              backgroundColor: e.my_rsvp === s ? theme.colors.brand : 'transparent',
                            }}
                          >
                            <Text
                              variant="label"
                              style={{ color: e.my_rsvp === s ? theme.colors.textOnBrand : theme.colors.text }}
                            >
                              {t(`events.rsvp.${s}` as const)}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}

                    {(canWrite || canDelete) ? (
                      <View style={{ flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.xs }}>
                        {canWrite ? (
                          <Pressable onPress={() => openEdit(e)}>
                            <Text variant="caption">{t('events.edit')}</Text>
                          </Pressable>
                        ) : null}
                        {canDelete ? (
                          <Pressable onPress={() => handleDelete(e)}>
                            <Text variant="caption" style={{ color: theme.colors.danger }}>
                              {t('events.delete')}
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

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  theme,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'number-pad' | 'email-address';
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
        keyboardType={keyboardType ?? 'default'}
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
          minHeight: multiline ? 72 : undefined,
        }}
      />
    </Stack>
  );
}

function toLocalInput(iso: string) {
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
