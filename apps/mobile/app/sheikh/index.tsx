import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { Stack as NavStack, router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import { type SheikhProfile, getMySheikhProfile } from '@/lib/qa';

export default function SheikhHomeScreen() {
  const { t } = useTranslation('qa');
  const { theme } = useUnistyles();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<SheikhProfile | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          setProfile(await getMySheikhProfile());
        } catch {
          // ignore
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const status = profile?.verification_status;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('sheikh.applyTitle'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : (
          <Stack gap="lg">
            <Button
              label={t('sheikh.directoryTitle')}
              variant="secondary"
              onPress={() => router.push('/sheikh/directory')}
            />

            {!profile ? (
              <Card>
                <Stack gap="sm">
                  <Text variant="headingSm">{t('sheikh.applyTitle')}</Text>
                  <Text variant="bodyMuted">{t('sheikh.applySubtitle')}</Text>
                  <Button label={t('sheikh.submit')} onPress={() => router.push('/sheikh/apply')} />
                </Stack>
              </Card>
            ) : (
              <Card>
                <Stack gap="sm">
                  <Text variant="headingSm">{profile.display_name}</Text>
                  <Text variant="caption">
                    {status === 'verified'
                      ? t('sheikh.verified')
                      : status === 'pending'
                        ? t('sheikh.pending')
                        : status === 'suspended'
                          ? t('sheikh.suspended')
                          : t('sheikh.rejected')}
                  </Text>
                  {status === 'verified' ? (
                    <Button label={t('inbox.sheikhTitle')} onPress={() => router.push('/sheikh/inbox')} />
                  ) : null}
                  <Button
                    label={t('sheikh.resubmit')}
                    variant="ghost"
                    onPress={() => router.push('/sheikh/apply')}
                  />
                </Stack>
              </Card>
            )}
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}
