import { useCallback, useState } from 'react';
import { Alert, Platform, ScrollView, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { PickedFileRow } from '@/components/PickedFileRow';
import { useSheikhProfile } from '@/hooks/use-feed';
import { applySheikh, pickI18n, uploadSheikhEvidence } from '@/lib/feed';
import { supabase } from '@/lib/supabase';

type PickedFile = { uri: string; name: string; mimeType: string };

function extFor(file: PickedFile): string {
  const fromName = file.name.includes('.') ? (file.name.split('.').pop() ?? '') : '';
  if (fromName) return fromName.toLowerCase();
  const m = file.mimeType;
  if (m.includes('pdf')) return 'pdf';
  if (m.includes('png')) return 'png';
  if (m.includes('webp')) return 'webp';
  if (m.includes('heic')) return 'heic';
  return 'jpg';
}

export default function SheikhApplyScreen() {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile, isLoading } = useSheikhProfile();

  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [credentials, setCredentials] = useState('');
  const [bio, setBio] = useState('');
  const [country, setCountry] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [existingPaths, setExistingPaths] = useState<string[]>([]);
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const inputStyle = {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: 12,
    color: theme.colors.text,
    padding: 14,
    fontSize: 15,
  } as const;

  const totalEvidence = existingPaths.length + files.length;
  const canSubmit =
    displayName.trim().length > 0 &&
    credentials.trim().length > 0 &&
    country.trim().length > 0 &&
    (contactEmail.trim().length > 0 || contactPhone.trim().length > 0) &&
    totalEvidence > 0;

  const startEdit = useCallback(() => {
    if (profile) {
      setDisplayName(profile.display_name ?? '');
      setSpecialization(pickI18n(profile.specialization, i18n.language));
      setBio(profile.bio ?? '');
      setCredentials(profile.credentials ?? '');
      setCountry(profile.country ?? '');
      setContactEmail(profile.contact_email ?? '');
      setContactPhone(profile.contact_phone ?? '');
      setExistingPaths(profile.evidence_paths ?? []);
    }
    setEditing(true);
  }, [profile, i18n.language]);

  const pickPhoto = useCallback(async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
      allowsMultipleSelection: true,
    });
    if (res.canceled) return;
    setFiles((prev) => [
      ...prev,
      ...res.assets.map((a) => ({
        uri: a.uri,
        name: a.fileName ?? `photo-${Date.now()}.jpg`,
        mimeType: a.mimeType ?? 'image/jpeg',
      })),
    ]);
  }, []);

  const pickDocument = useCallback(async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['image/*', 'application/pdf'],
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (res.canceled) return;
    setFiles((prev) => [
      ...prev,
      ...res.assets.map((a) => ({
        uri: a.uri,
        name: a.name ?? `document-${Date.now()}`,
        mimeType: a.mimeType ?? 'application/pdf',
      })),
    ]);
  }, []);

  const submit = useCallback(async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) throw new Error('auth required');

      const uploaded: string[] = [];
      for (const file of files) {
        const body =
          Platform.OS === 'web'
            ? await (await fetch(file.uri)).blob()
            : await new File(file.uri).arrayBuffer();
        const path = await uploadSheikhEvidence(
          uid,
          body as Blob | ArrayBuffer,
          extFor(file),
          file.mimeType,
        );
        uploaded.push(path);
      }

      const lang = (i18n.language?.slice(0, 2) || 'en') as 'en' | 'ar' | 'ur';
      await applySheikh({
        displayName: displayName.trim(),
        specialization: { [lang]: specialization.trim() || undefined },
        bio: bio.trim() || null,
        credentials: credentials.trim(),
        country: country.trim(),
        contactEmail: contactEmail.trim() || null,
        contactPhone: contactPhone.trim() || null,
        evidencePaths: [...existingPaths, ...uploaded],
      });
      Alert.alert(t('sheikh.applicationPending'));
      router.back();
    } catch (err) {
      Alert.alert(t('post.error'), err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }, [
    canSubmit,
    files,
    existingPaths,
    displayName,
    specialization,
    bio,
    credentials,
    country,
    contactEmail,
    contactPhone,
    i18n.language,
    t,
    router,
  ]);

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.background,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <Text variant="bodyMuted">{t('loading')}</Text>
      </View>
    );
  }

  // Existing application — show status (unless the applicant chose to re-apply).
  if (profile && !editing) {
    const isPending = profile.verification_status === 'pending';
    const isRejected = profile.verification_status === 'rejected';
    const isVerified = profile.verification_status === 'verified';

    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: theme.colors.background }}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      >
        <Box paddingX="lg" paddingY="lg" gap="lg" style={{ alignItems: 'center', paddingTop: 60 }}>
          <MaterialIcons
            name={isVerified ? 'verified' : isPending ? 'hourglass-top' : 'cancel'}
            size={60}
            color={isVerified ? theme.colors.brand : isPending ? theme.colors.warning : theme.colors.danger}
          />
          <Text variant="headingMd" style={{ textAlign: 'center' }}>
            {isVerified
              ? profile.display_name
              : isPending
                ? t('sheikh.applicationPending')
                : t('sheikh.applicationRejected')}
          </Text>
          {isRejected ? <Button label={t('sheikh.editReapply')} onPress={startEdit} /> : null}
        </Box>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      keyboardShouldPersistTaps="handled"
    >
      <Box paddingX="lg" paddingY="lg" gap="lg">
        <Text variant="displayMd">{t('sheikh.apply')}</Text>
        <Text variant="bodyMuted">{t('sheikh.applyIntro')}</Text>

        <Stack gap="md">
          <Field label={t('sheikh.displayName')}>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              style={inputStyle}
              maxLength={100}
            />
          </Field>

          <Field label={t('sheikh.credentials')}>
            <Text variant="caption">{t('sheikh.credentialsHelp')}</Text>
            <TextInput
              value={credentials}
              onChangeText={setCredentials}
              placeholder={t('sheikh.credentialsPlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              style={[inputStyle, { minHeight: 88, textAlignVertical: 'top' }]}
              multiline
              maxLength={500}
            />
          </Field>

          <Field label={t('sheikh.specialization')}>
            <TextInput
              value={specialization}
              onChangeText={setSpecialization}
              placeholder={t('sheikh.specializationPlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              style={inputStyle}
              maxLength={200}
            />
          </Field>

          <Field label={t('sheikh.bio')}>
            <TextInput
              value={bio}
              onChangeText={setBio}
              placeholder={t('sheikh.bioPlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              style={[inputStyle, { minHeight: 88, textAlignVertical: 'top' }]}
              multiline
              maxLength={800}
            />
          </Field>

          <Field label={t('sheikh.country')}>
            <TextInput
              value={country}
              onChangeText={setCountry}
              placeholder={t('sheikh.countryPlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              style={inputStyle}
              maxLength={100}
            />
          </Field>

          <Field label={t('sheikh.contactEmail')}>
            <TextInput
              value={contactEmail}
              onChangeText={setContactEmail}
              placeholder={t('sheikh.contactEmailPlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              style={inputStyle}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={200}
            />
          </Field>

          <Field label={t('sheikh.contactPhone')}>
            <TextInput
              value={contactPhone}
              onChangeText={setContactPhone}
              placeholder={t('sheikh.contactPhonePlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              style={inputStyle}
              keyboardType="phone-pad"
              maxLength={40}
            />
          </Field>

          <Stack gap="xs">
            <Text variant="label">{t('sheikh.evidence')}</Text>
            <Text variant="caption">{t('sheikh.evidenceHelp')}</Text>
            <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Button label={t('sheikh.addPhoto')} variant="secondary" onPress={pickPhoto} />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label={t('sheikh.addDocument')}
                  variant="secondary"
                  onPress={pickDocument}
                />
              </View>
            </View>

            {existingPaths.map((p) => (
              <PickedFileRow
                key={p}
                name={p.split('/').pop() ?? p}
                onRemove={() => setExistingPaths((prev) => prev.filter((x) => x !== p))}
              />
            ))}
            {files.map((f, i) => (
              <PickedFileRow
                key={`${f.uri}-${i}`}
                name={f.name}
                onRemove={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
              />
            ))}
          </Stack>

          <Button
            label={submitting ? t('post.submitting') : t('sheikh.submitApplication')}
            onPress={submit}
            disabled={submitting || !canSubmit}
          />
        </Stack>
      </Box>
    </ScrollView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Stack gap="xs">
      <Text variant="label">{label}</Text>
      {children}
    </Stack>
  );
}
