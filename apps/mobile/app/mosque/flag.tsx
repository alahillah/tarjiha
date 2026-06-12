import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { useAuth } from '@/hooks/use-auth';
import { FLAG_REASONS, reportMosque, type FlagReason } from '@/lib/mosques';

export default function FlagMosqueScreen() {
  const { mosqueId } = useLocalSearchParams<{ mosqueId: string }>();
  const { user } = useAuth();
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const router = useRouter();

  const [reason, setReason] = useState<FlagReason | null>(null);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = useMemo(() => Boolean(reason && user?.id && mosqueId), [
    reason,
    user?.id,
    mosqueId,
  ]);

  const onSubmit = async () => {
    if (!user?.id || !mosqueId || !reason) {
      if (!reason) Alert.alert(t('flag.validation.reasonRequired'));
      return;
    }
    setSubmitting(true);
    try {
      await reportMosque({
        mosqueId,
        reporterId: user.id,
        reason,
        details: details.trim() || undefined,
      });
      Alert.alert(t('flag.successTitle'), t('flag.successBody'));
      router.back();
    } catch (e) {
      console.warn('reportMosque error', e);
      Alert.alert(
        t('flag.errorTitle'),
        String(e instanceof Error ? e.message : e)
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl }}
    >
      <Box>
        <Stack gap="lg">
          <Stack gap="xs">
            <Text variant="displayMd">{t('flag.title')}</Text>
            <Text variant="bodyMuted">{t('flag.subtitle')}</Text>
          </Stack>

          <Stack gap="sm">
            {FLAG_REASONS.map((r) => {
              const selected = reason === r;
              return (
                <Pressable key={r} onPress={() => setReason(r)}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      padding: theme.spacing.md,
                      borderRadius: 12,
                      borderWidth: selected ? 2 : 1,
                      borderColor: selected ? theme.colors.brand : theme.colors.border,
                      backgroundColor: selected ? theme.colors.brandSoft : theme.colors.surface,
                    }}
                  >
                    <View
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 10,
                        borderWidth: 2,
                        borderColor: selected ? theme.colors.brand : theme.colors.border,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {selected ? (
                        <View
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 5,
                            backgroundColor: theme.colors.brand,
                          }}
                        />
                      ) : null}
                    </View>
                    <Text style={{ flex: 1 }}>{t(`flag.reasons.${r}`)}</Text>
                  </View>
                </Pressable>
              );
            })}
          </Stack>

          <Stack gap="xs">
            <Text variant="label">{t('flag.detailsLabel')}</Text>
            <TextInput
              value={details}
              onChangeText={setDetails}
              placeholder={t('flag.detailsPlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              multiline
              numberOfLines={4}
              style={{
                borderWidth: 1,
                borderColor: theme.colors.border,
                borderRadius: 12,
                padding: theme.spacing.md,
                minHeight: 96,
                color: theme.colors.text,
                backgroundColor: theme.colors.surface,
                textAlignVertical: 'top',
              }}
            />
          </Stack>

          <Stack gap="sm">
            <Button
              label={submitting ? t('flag.submitting') : t('flag.submit')}
              onPress={onSubmit}
              disabled={!canSubmit || submitting}
              fullWidth
            />
            <Button
              label={t('flag.cancel')}
              variant="ghost"
              onPress={() => router.back()}
              disabled={submitting}
              fullWidth
            />
          </Stack>
        </Stack>
      </Box>
    </ScrollView>
  );
}
