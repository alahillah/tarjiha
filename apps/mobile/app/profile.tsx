import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, TextInput, View } from 'react-native';
import { Stack as NavStack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Card, Stack, Text } from '@tarjiha/ui';

import { useAuth } from '@/hooks/use-auth';
import { useProfile } from '@/hooks/use-profile';
import { deleteAccount } from '@/lib/account';

export default function ProfileScreen() {
  const { t } = useTranslation('more');
  const { theme } = useUnistyles();
  const router = useRouter();
  const { user, isAnonymous } = useAuth();
  const { profile, isLoading, updateProfile } = useProfile();

  const [displayName, setDisplayName] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setDisplayName(profile?.display_name ?? '');
  }, [profile?.display_name]);

  const onSave = async () => {
    const trimmed = displayName.trim();
    if (!trimmed) {
      Alert.alert(t('profile.nameRequired'));
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ display_name: trimmed });
      Alert.alert(t('profile.saved'));
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(t('deleteAccount.confirmTitle'), t('deleteAccount.confirmMessage'), [
      { text: t('deleteAccount.cancel'), style: 'cancel' },
      {
        text: t('deleteAccount.confirm'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteAccount();
            // Session is cleared; AuthProvider re-bootstraps a guest session,
            // so Home is browsable again immediately.
            router.replace('/');
          } catch (e) {
            Alert.alert(t('deleteAccount.failed'), String((e as Error)?.message ?? e));
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('rows.profile'), headerShown: true }} />
      <Box paddingX="lg" paddingY="lg" gap="lg">
        {isLoading ? (
          <ActivityIndicator />
        ) : (
          <>
            <Card>
              <Stack gap="md">
                <Text variant="caption" color="textMuted">
                  {t('profile.email')}
                </Text>
                <Text variant="body">{user?.email ?? '—'}</Text>
              </Stack>
            </Card>

            <Card>
              <Stack gap="sm">
                <Text variant="caption" color="textMuted">
                  {t('profile.displayName')}
                </Text>
                <TextInput
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder={t('profile.displayNamePlaceholder')}
                  placeholderTextColor={theme.colors.textMuted}
                  style={{
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    color: theme.colors.text,
                    backgroundColor: theme.colors.surface,
                  }}
                />
                <Button onPress={onSave} loading={saving} disabled={saving} label={t('profile.save')} />
              </Stack>
            </Card>

            <Card>
              <Stack gap="sm">
                <Text variant="headingSm">{t('profile.prayerCalc')}</Text>
                <Text variant="bodyMuted">{t('profile.prayerCalcHint')}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Text variant="caption" color="textMuted">
                    {t('profile.calcMethod')}:
                  </Text>
                  <Text variant="caption">{profile?.calc_method ? t(`mosque:times.calcMethods.${profile.calc_method}`, { defaultValue: profile.calc_method }) : '—'}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Text variant="caption" color="textMuted">
                    {t('profile.asrSchool')}:
                  </Text>
                  <Text variant="caption">{profile?.asr_school ? t(`mosque:times.asrSchools.${profile.asr_school}`, { defaultValue: profile.asr_school }) : '—'}</Text>
                </View>
                <Button
                  variant="secondary"
                  onPress={() => router.push('/(onboarding)/prayer')}
                  label={t('profile.editPrayerCalc')}
                />
              </Stack>
            </Card>

            {/* Account deletion — real accounts only; guests have nothing to
                delete (their data is discarded by signing out). */}
            {!isAnonymous ? (
              <Card>
                <Stack gap="sm">
                  <Text variant="headingSm">{t('deleteAccount.title')}</Text>
                  <Text variant="bodyMuted">{t('deleteAccount.hint')}</Text>
                  <Button
                    variant="danger"
                    onPress={confirmDelete}
                    loading={deleting}
                    disabled={deleting}
                    label={deleting ? t('deleteAccount.deleting') : t('deleteAccount.button')}
                  />
                </Stack>
              </Card>
            ) : null}
          </>
        )}
      </Box>
    </ScrollView>
  );
}
