import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';
import { Stack as NavStack, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import { type QaReportItem, listReports, resolveReport } from '@/lib/qa';
import { formatDateTime } from '@/lib/datetime';

export default function StaffReportsScreen() {
  const { t, i18n } = useTranslation('qa');
  const { theme } = useUnistyles();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<QaReportItem[]>([]);

  const refresh = useCallback(async () => {
    try {
      setItems(await listReports(100));
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        if (!cancelled) await refresh();
      })();
      return () => {
        cancelled = true;
      };
    }, [refresh]),
  );

  const act = async (id: string, action: 'dismiss' | 'unpublish') => {
    try {
      await resolveReport(id, action);
      Alert.alert(t(action === 'unpublish' ? 'reports.resolved' : 'reports.dismissed'));
      await refresh();
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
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
      <NavStack.Screen options={{ title: t('reports.title'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.lg }}>
        {items.length === 0 ? (
          <Text variant="bodyMuted">{t('reports.empty')}</Text>
        ) : (
          <Stack gap="md">
            {items.map((it) => (
              <Card key={it.id}>
                <Stack gap="xs">
                  <Text variant="caption" color="textMuted">
                    {t(`reports.target.${it.target_type}` as const)} ·{' '}
                    {formatDateTime(it.created_at, i18n.language)}
                  </Text>
                  {it.preview ? <Text variant="label">{it.preview}</Text> : null}
                  <Text variant="bodyMuted">
                    {t('reports.reasonLabel')}: {it.reason}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: theme.spacing.md, marginTop: theme.spacing.sm }}>
                    <Button
                      label={t('reports.unpublish')}
                      variant="secondary"
                      onPress={() => act(it.id, 'unpublish')}
                    />
                    <Button
                      label={t('reports.dismiss')}
                      variant="ghost"
                      onPress={() => act(it.id, 'dismiss')}
                    />
                  </View>
                </Stack>
              </Card>
            ))}
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}
