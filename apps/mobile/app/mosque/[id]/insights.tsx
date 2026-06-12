import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';
import { Stack as NavStack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Card, Stack, Text } from '@tarjiha/ui';

import { supabase } from '@/lib/supabase';
import { ProGate } from '@/components/pro-gate';

type DailyJoin = { day: string; count: number };
type Insights = {
  members_total: number;
  members_new: number;
  admins_total: number;
  pending_invites: number;
  upcoming_events: number;
  active_announcements: number;
  push_24h: number;
  push_failed_24h: number;
  window_days: number;
  daily_joins: DailyJoin[];
  push_by_status: Record<string, number>;
};

export default function InsightsScreen() {
  const { id: mosqueId } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Insights | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!mosqueId) return;
    const { data: res, error: err } = await supabase.rpc('mosque_insights', {
      p_mosque: mosqueId,
      p_days: 30,
    } as never);
    if (err) throw err;
    setData(res as unknown as Insights);
  }, [mosqueId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try { await refresh(); }
      catch (e) {
        const msg = String((e as Error)?.message ?? e);
        if (!cancelled) { setError(msg); Alert.alert(msg); }
      } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [refresh]);

  const maxJoin = Math.max(1, ...(data?.daily_joins.map((d) => d.count) ?? [1]));

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('insights.title'), headerShown: true }} />
      <ProGate mosqueId={mosqueId} feature="insights">
      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : error ? (
          <Text variant="bodyMuted" color="danger">{error}</Text>
        ) : !data ? (
          <Text variant="bodyMuted">{t('insights.empty')}</Text>
        ) : (
          <Stack gap="lg">
            <Text variant="caption">{t('insights.window', { days: data.window_days })}</Text>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md }}>
              <Kpi label={t('insights.membersTotal')} value={data.members_total} theme={theme} />
              <Kpi label={t('insights.membersNew')} value={data.members_new} theme={theme} />
              <Kpi label={t('insights.adminsTotal')} value={data.admins_total} theme={theme} />
              <Kpi label={t('insights.pendingInvites')} value={data.pending_invites} theme={theme} />
              <Kpi label={t('insights.upcomingEvents')} value={data.upcoming_events} theme={theme} />
              <Kpi label={t('insights.activeAnnouncements')} value={data.active_announcements} theme={theme} />
              <Kpi label={t('insights.push24h')} value={data.push_24h} theme={theme} />
              <Kpi label={t('insights.pushFailed24h')} value={data.push_failed_24h} theme={theme} />
            </View>

            <Card>
              <Stack gap="sm">
                <Text variant="headingSm">{t('insights.joinsChart')}</Text>
                {data.daily_joins.length === 0 ? (
                  <Text variant="bodyMuted">{t('insights.noJoins')}</Text>
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 120 }}>
                    {data.daily_joins.map((d) => (
                      <View key={d.day} style={{
                        flex: 1,
                        height: `${Math.max(4, (d.count / maxJoin) * 100)}%`,
                        backgroundColor: theme.colors.brand,
                        borderRadius: 2,
                      }} />
                    ))}
                  </View>
                )}
              </Stack>
            </Card>

            <Card>
              <Stack gap="xs">
                <Text variant="headingSm">{t('insights.pushBreakdown')}</Text>
                {Object.keys(data.push_by_status).length === 0 ? (
                  <Text variant="bodyMuted">{t('insights.noPush')}</Text>
                ) : (
                  Object.entries(data.push_by_status).map(([k, v]) => (
                    <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text>{k}</Text>
                      <Text variant="label">{v}</Text>
                    </View>
                  ))
                )}
              </Stack>
            </Card>
          </Stack>
        )}
      </ScrollView>
      </ProGate>
    </View>
  );
}

function Kpi({ label, value, theme }: {
  label: string; value: number;
  theme: ReturnType<typeof useUnistyles>['theme'];
}) {
  return (
    <View style={{
      flexGrow: 1, flexBasis: '30%',
      padding: theme.spacing.md, borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surface,
      borderWidth: 1, borderColor: theme.colors.border,
    }}>
      <Text variant="caption">{label}</Text>
      <Text variant="headingMd">{value}</Text>
    </View>
  );
}
