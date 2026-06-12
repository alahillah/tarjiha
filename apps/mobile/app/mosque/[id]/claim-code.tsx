import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Stack as NavStack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import { supabase } from '@/lib/supabase';
import { isMosqueAdmin } from '@/lib/iqamah';
import { createClaimCode, generateOnSiteCode } from '@/lib/claims';

export default function ClaimCodeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();

  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [ttlDays, setTtlDays] = useState('30');
  const [code, setCode] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        if (!cancelled) setLoading(false);
        return;
      }
      try {
        const ok = await isMosqueAdmin(id, auth.user.id);
        if (!cancelled) setAllowed(ok);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleGenerate = async () => {
    if (!id) return;
    setSaving(true);
    try {
      const generated = generateOnSiteCode(8);
      const ttl = Math.max(1, Math.min(365, parseInt(ttlDays, 10) || 30));
      await createClaimCode(id, generated, ttl);
      setCode(generated);
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    if (!code) return;
    await Clipboard.setStringAsync(code);
    Alert.alert(t('claim.generateCode.copied'));
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('claim.generateCode.title'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : !allowed ? (
          <Card>
            <Text variant="bodyMuted">{t('claim.generateCode.notAllowed')}</Text>
          </Card>
        ) : (
          <Stack gap="md">
            <Text variant="bodyMuted">{t('claim.generateCode.intro')}</Text>
            <Card>
              <Stack gap="sm">
                <Text>{t('claim.generateCode.ttl')}</Text>
                <TextInput
                  value={ttlDays}
                  onChangeText={setTtlDays}
                  keyboardType="number-pad"
                  maxLength={3}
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
                <Button
                  label={t('claim.generateCode.create')}
                  onPress={handleGenerate}
                  disabled={saving}
                />
              </Stack>
            </Card>
            {code ? (
              <Card>
                <Stack gap="sm">
                  <Text variant="bodyMuted">{t('claim.generateCode.generated')}</Text>
                  <Text variant="displayMd" style={{ letterSpacing: 4 }}>
                    {code}
                  </Text>
                  <Text variant="bodyMuted">{t('claim.generateCode.copyHint')}</Text>
                  <Button
                    label={t('claim.generateCode.copy')}
                    onPress={handleCopy}
                  />
                  <Button
                    label={t('claim.generateCode.done')}
                    variant="secondary"
                    onPress={() => router.back()}
                  />
                </Stack>
              </Card>
            ) : null}
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}
