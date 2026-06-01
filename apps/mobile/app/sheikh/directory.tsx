import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { Stack as NavStack, router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import { type VerifiedSheikh, listVerifiedSheikhs } from '@/lib/qa';

export default function SheikhDirectoryScreen() {
  const { t } = useTranslation('qa');
  const { theme } = useUnistyles();
  const [loading, setLoading] = useState(true);
  const [sheikhs, setSheikhs] = useState<VerifiedSheikh[]>([]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          setSheikhs(await listVerifiedSheikhs());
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

  const ask = (sheikhId: string) =>
    router.push({ pathname: '/qa/ask', params: { scope: 'independent', sheikhId } });

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('sheikh.directoryTitle'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : (
          <Stack gap="md">
            <Text variant="bodyMuted">{t('sheikh.directorySubtitle')}</Text>
            <Button
              label={t('ask.openPool')}
              variant="secondary"
              onPress={() => router.push({ pathname: '/qa/ask', params: { scope: 'independent' } })}
            />
            {sheikhs.length === 0 ? (
              <Text variant="bodyMuted">{t('sheikh.noSheikhs')}</Text>
            ) : (
              sheikhs.map((s) => (
                <Card key={s.user_id}>
                  <Stack gap="xs">
                    <Text variant="headingSm">{s.display_name}</Text>
                    {s.qualifications ? (
                      <Text variant="bodyMuted">{s.qualifications}</Text>
                    ) : null}
                    {s.madhhab ? (
                      <Text variant="caption">{s.madhhab}</Text>
                    ) : s.approach ? (
                      <Text variant="caption">
                        {t('sheikh.approachLabel')}: {s.approach}
                      </Text>
                    ) : s.affiliation ? (
                      <Text variant="caption">
                        {t('sheikh.affiliationLabel')}: {s.affiliation}
                      </Text>
                    ) : null}
                    {s.topics?.length ? (
                      <Text variant="caption">
                        {t('sheikh.topicsLabel')}: {s.topics.join(', ')}
                      </Text>
                    ) : null}
                    <Text variant="caption">
                      {s.accepting_questions
                        ? t('sheikh.accepting')
                        : t('sheikh.notAccepting')}
                    </Text>
                    {s.accepting_questions ? (
                      <Button label={t('cta')} onPress={() => ask(s.user_id)} />
                    ) : null}
                  </Stack>
                </Card>
              ))
            )}
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}
