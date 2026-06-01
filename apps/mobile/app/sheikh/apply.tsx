import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, TextInput, View } from 'react-native';
import { Stack as NavStack, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Stack, Text } from '@tarjiha/ui';

import { type AppLocale, applyAsSheikh, getMySheikhProfile } from '@/lib/qa';

export default function SheikhApplyScreen() {
  const { t, i18n } = useTranslation('qa');
  const { theme } = useUnistyles();
  const lang = ((i18n.language as AppLocale) || 'en') as AppLocale;

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [ijazah, setIjazah] = useState('');
  const [madhhab, setMadhhab] = useState('');
  const [approach, setApproach] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [regions, setRegions] = useState('');
  const [topics, setTopics] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const p = await getMySheikhProfile();
        if (p) {
          setDisplayName(p.display_name ?? '');
          setBio(p.bio ?? '');
          setQualifications(p.qualifications ?? '');
          setIjazah(p.ijazah_url ?? '');
          setMadhhab(p.madhhab ?? '');
          setApproach(p.approach ?? '');
          setAffiliation(p.affiliation ?? '');
          setRegions((p.regions ?? []).join(', '));
          setTopics((p.topics ?? []).join(', '));
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const csv = (s: string) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);

  const submit = async () => {
    if (!displayName.trim()) return;
    setBusy(true);
    try {
      await applyAsSheikh({
        displayName: displayName.trim(),
        bio: bio.trim() || null,
        qualifications: qualifications.trim() || null,
        ijazahUrl: ijazah.trim() || null,
        madhhab: madhhab.trim() || null,
        approach: approach.trim() || null,
        affiliation: affiliation.trim() || null,
        languages: [lang],
        regions: csv(regions),
        topics: csv(topics),
      });
      Alert.alert(t('sheikh.pending'));
      router.back();
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={theme.colors.brand} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('sheikh.applyTitle'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.lg }}>
        <Stack gap="md">
          <Text variant="bodyMuted">{t('sheikh.applySubtitle')}</Text>
          <Field label={t('sheikh.displayName')} value={displayName} onChangeText={setDisplayName} theme={theme} />
          <Field label={t('sheikh.bio')} value={bio} onChangeText={setBio} multiline theme={theme} />
          <Field label={t('sheikh.qualifications')} value={qualifications} onChangeText={setQualifications} multiline theme={theme} />
          <Field label={t('sheikh.ijazah')} value={ijazah} onChangeText={setIjazah} theme={theme} />
          <Field label={t('sheikh.madhhab')} value={madhhab} onChangeText={setMadhhab} theme={theme} />
          <Field label={t('sheikh.approach')} value={approach} onChangeText={setApproach} placeholder={t('sheikh.approachPlaceholder')} theme={theme} />
          <Field label={t('sheikh.affiliation')} value={affiliation} onChangeText={setAffiliation} theme={theme} />
          <Field label={t('sheikh.regions')} value={regions} onChangeText={setRegions} theme={theme} />
          <Field label={t('sheikh.topics')} value={topics} onChangeText={setTopics} theme={theme} />
          <Button
            label={busy ? t('sheikh.submitting') : t('sheikh.submit')}
            onPress={submit}
            disabled={busy || !displayName.trim()}
          />
        </Stack>
      </ScrollView>
    </View>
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
          minHeight: multiline ? 72 : undefined,
        }}
      />
    </Stack>
  );
}
