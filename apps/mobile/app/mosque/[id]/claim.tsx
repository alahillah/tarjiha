import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Stack as NavStack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import { PickedFileRow } from '@/components/PickedFileRow';
import { supabase } from '@/lib/supabase';
import {
  getMyClaimForMosque,
  submitClaimForReview,
  submitClaimWithCode,
  uploadClaimEvidence,
  type ClaimMethod,
} from '@/lib/claims';

type Method = ClaimMethod;
type EvidenceFile = { uri: string; name: string; mimeType: string };

export default function ClaimScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();

  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [existingStatus, setExistingStatus] = useState<string | null>(null);

  const [method, setMethod] = useState<Method>('on_site_code');
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<EvidenceFile[]>([]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id ?? null;
      if (cancelled) return;
      setUserId(uid);
      if (uid) {
        try {
          const claim = await getMyClaimForMosque(id, uid);
          if (!cancelled) setExistingStatus(claim?.status ?? null);
        } catch {
          /* ignore */
        }
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const pickPhoto = async () => {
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
  };

  const pickDocument = async () => {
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
  };

  const handleSubmit = async () => {
    if (!id || !userId) return;
    if (method === 'on_site_code' && code.trim().length < 6) {
      Alert.alert(t('claim.codeTooShort'));
      return;
    }
    if (method === 'document' && files.length === 0) {
      Alert.alert(t('claim.evidenceRequired'));
      return;
    }
    setSubmitting(true);
    try {
      if (method === 'on_site_code') {
        await submitClaimWithCode(id, code);
        Alert.alert(t('claim.successInstant'));
        router.back();
        return;
      }

      const evidencePaths: string[] = [];
      if (method === 'document') {
        for (const file of files) {
          const ext = (
            file.name.includes('.')
              ? file.name.split('.').pop()!
              : file.mimeType.includes('pdf')
                ? 'pdf'
                : 'jpg'
          ).toLowerCase();
          const body =
            Platform.OS === 'web'
              ? await (await fetch(file.uri)).blob()
              : await new File(file.uri).arrayBuffer();
          const path = await uploadClaimEvidence(
            userId,
            id,
            body as Blob | ArrayBuffer,
            ext,
            file.mimeType,
          );
          evidencePaths.push(path);
        }
      }

      await submitClaimForReview({
        mosqueId: id,
        method: method as Exclude<Method, 'on_site_code'>,
        contactPhone: method === 'phone' ? phone.trim() || null : null,
        evidencePaths,
        notes: notes.trim() || null,
      });
      Alert.alert(t('claim.successPending'));
      router.back();
    } catch (e) {
      const msg = (e as Error)?.message ?? String(e);
      Alert.alert(
        msg === 'location_permission_required' ? t('claim.errorLocation') : t('claim.errorGeneric'),
        msg === 'location_permission_required' ? undefined : msg,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const methods = useMemo<{ key: Method; label: string; help: string }[]>(
    () => [
      {
        key: 'on_site_code',
        label: t('claim.methodOnSiteCode'),
        help: t('claim.methodOnSiteCodeHelp'),
      },
      { key: 'phone', label: t('claim.methodPhone'), help: t('claim.methodPhoneHelp') },
      { key: 'document', label: t('claim.methodDocument'), help: t('claim.methodDocumentHelp') },
    ],
    [t],
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('claim.title'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : (
          <Stack gap="md">
            <Text variant="bodyMuted">{t('claim.intro')}</Text>

            {existingStatus === 'pending' ? (
              <Card>
                <Text>{t('claim.statusPending')}</Text>
              </Card>
            ) : existingStatus === 'verified' ? (
              <Card>
                <Text>{t('claim.statusVerified')}</Text>
              </Card>
            ) : null}

            <Card>
              <Stack gap="sm">
                <Text variant="bodyMuted">{t('claim.method')}</Text>
                {methods.map((m) => {
                  const selected = method === m.key;
                  return (
                    <Pressable
                      key={m.key}
                      onPress={() => setMethod(m.key)}
                      style={{
                        padding: theme.spacing.md,
                        borderRadius: theme.radii.md,
                        borderWidth: 1,
                        borderColor: selected ? theme.colors.brand : theme.colors.border,
                        backgroundColor: selected ? theme.colors.surfaceMuted : 'transparent',
                      }}
                    >
                      <Text style={{ fontWeight: selected ? '700' : '500' }}>{m.label}</Text>
                      <Text variant="bodyMuted">{m.help}</Text>
                    </Pressable>
                  );
                })}
              </Stack>
            </Card>

            {method === 'on_site_code' ? (
              <Card>
                <Stack gap="sm">
                  <Text>{t('claim.code')}</Text>
                  <TextInput
                    value={code}
                    onChangeText={(v) => setCode(v.toUpperCase())}
                    placeholder={t('claim.codePlaceholder')}
                    placeholderTextColor={theme.colors.textMuted}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={12}
                    style={inputStyle(theme)}
                  />
                </Stack>
              </Card>
            ) : null}

            {method === 'phone' ? (
              <Card>
                <Stack gap="sm">
                  <Text>{t('claim.phone')}</Text>
                  <TextInput
                    value={phone}
                    onChangeText={setPhone}
                    placeholder={t('claim.phonePlaceholder')}
                    placeholderTextColor={theme.colors.textMuted}
                    keyboardType="phone-pad"
                    style={inputStyle(theme)}
                  />
                </Stack>
              </Card>
            ) : null}

            {method === 'document' ? (
              <Card>
                <Stack gap="sm">
                  <Text>{t('claim.evidence')}</Text>
                  <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                    <View style={{ flex: 1 }}>
                      <Button label={t('claim.addPhoto')} variant="secondary" onPress={pickPhoto} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button
                        label={t('claim.addDocument')}
                        variant="secondary"
                        onPress={pickDocument}
                      />
                    </View>
                  </View>
                  {files.map((f, i) => (
                    <PickedFileRow
                      key={`${f.uri}-${i}`}
                      name={f.name}
                      onRemove={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                    />
                  ))}
                </Stack>
              </Card>
            ) : null}

            {method !== 'on_site_code' ? (
              <Card>
                <Stack gap="sm">
                  <Text>{t('claim.notes')}</Text>
                  <TextInput
                    value={notes}
                    onChangeText={setNotes}
                    placeholder={t('claim.notesPlaceholder')}
                    placeholderTextColor={theme.colors.textMuted}
                    multiline
                    numberOfLines={4}
                    style={[inputStyle(theme), { minHeight: 96, textAlignVertical: 'top' }]}
                  />
                </Stack>
              </Card>
            ) : null}

            <Button
              label={submitting ? t('claim.submitting') : t('claim.submit')}
              onPress={handleSubmit}
              disabled={submitting || !userId}
            />
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}

function inputStyle(theme: ReturnType<typeof useUnistyles>['theme']) {
  return {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    color: theme.colors.text,
    backgroundColor: theme.colors.surface,
  } as const;
}
