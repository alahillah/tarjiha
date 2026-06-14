import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, View } from 'react-native';
import { Link, Stack as NavStack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import { supabase } from '@/lib/supabase';
import type { Database } from '@tarjiha/supabase';
import {
  type MosquePermission,
  type MyPermissions,
  can,
  getMyMosquePermissions,
} from '@/lib/permissions';
import {
  checkoutUrl,
  isPro,
  portalUrl,
  useMosqueEntitlement,
} from '@/lib/entitlements';

type Overview =
  Database['public']['Functions']['mosque_admin_overview']['Returns'][number];

export default function AdminDashboardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [perms, setPerms] = useState<MyPermissions | null>(null);
  const { entitlement } = useMosqueEntitlement(id);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const [p, { data, error }] = await Promise.all([
          getMyMosquePermissions(id),
          supabase.rpc('mosque_admin_overview', { p_mosque: id }),
        ]);
        if (error) throw error;
        if (!cancelled) {
          setPerms(p);
          setOverview(data?.[0] ?? null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('admin.title'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl, gap: theme.spacing.lg }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.brand} />
        ) : !overview || !perms ? (
          <Text variant="bodyMuted">{t('admin.notAdmin')}</Text>
        ) : (
          <Stack gap="lg">
            <Card>
              <Stack gap="xs">
                <Text variant="caption">{t('admin.role')}</Text>
                <Text variant="headingSm">{t(`team.roles.${perms.role}` as const)}</Text>
              </Stack>
            </Card>

            <Card>
              <Stack gap="sm">
                <Stack gap="xs">
                  <Text variant="caption">{t('admin.plan')}</Text>
                  <Text variant="headingSm">
                    {t(`membership.tiers.${entitlement?.tier ?? 'free'}` as const, {
                      defaultValue: entitlement?.tier ?? 'free',
                    })}
                  </Text>
                  {isPro(entitlement) && entitlement?.currentPeriodEnd ? (
                    <Text variant="bodyMuted">
                      {t(
                        entitlement.cancelAtPeriodEnd
                          ? 'admin.cancelsOn'
                          : 'admin.renewsOn',
                        {
                          date: new Date(
                            entitlement.currentPeriodEnd,
                          ).toLocaleDateString(undefined, {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                          }),
                        },
                      )}
                    </Text>
                  ) : null}
                </Stack>
                {isPro(entitlement) ? (
                  can(perms, 'billing.manage') ? (
                    <Button
                      label={t('admin.manageBilling')}
                      variant="secondary"
                      onPress={async () => {
                        try {
                          const { data, error } = await supabase.functions.invoke<{
                            url: string;
                          }>('stripe-portal', {
                            body: { mosque_id: id! },
                          });
                          if (error) throw error;
                          const url = (data as { cancel_url?: string })?.cancel_url ?? (data as { url?: string })?.url;
                          if (url) await Linking.openURL(url);
                        } catch (e) {
                          await Linking.openURL(portalUrl(id!));
                        }
                      }}
                      fullWidth
                    />
                  ) : null
                ) : (
                  <Button
                    label={t('paywall.upgrade')}
                    onPress={() => Linking.openURL(checkoutUrl('pro', id!))}
                    fullWidth
                  />
                )}
              </Stack>
            </Card>

            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: theme.spacing.sm,
              }}
            >
              <Kpi label={t('admin.kpis.members')} value={Number(overview.member_count)} theme={theme} />
              <Kpi label={t('admin.kpis.admins')} value={Number(overview.admin_count)} theme={theme} />
              <Kpi label={t('admin.kpis.pendingInvites')} value={Number(overview.pending_invites)} theme={theme} />
              <Kpi label={t('admin.kpis.openFlags')} value={Number(overview.open_flags)} theme={theme} />
              <Kpi label={t('admin.kpis.pendingClaims')} value={Number(overview.pending_claims)} theme={theme} />
            </View>

            {overview.next_adhan_at ? (
              <Card>
                <Stack gap="xs">
                  <Text variant="caption">{t('admin.nextPrayer')}</Text>
                  <Text variant="headingMd">
                    {overview.next_prayer
                      ? t(`membership.prayers.${overview.next_prayer}` as const)
                      : ''}{' '}
                    {new Date(overview.next_adhan_at).toLocaleTimeString(undefined, {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                  {overview.next_iqamah_at ? (
                    <Text variant="bodyMuted">
                      {t('admin.iqamah')}{' '}
                      {new Date(overview.next_iqamah_at).toLocaleTimeString(undefined, {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  ) : null}
                </Stack>
              </Card>
            ) : null}

            <Stack gap="sm">
              <Text variant="headingSm">{t('admin.quickActions')}</Text>
              <QuickAction
                show={can(perms, 'prayer.edit')}
                pathname="/mosque/[id]/iqamah"
                id={id!}
                label={t('iqamah.manageButton')}
              />
              <QuickAction
                show={can(perms, 'prayer.override')}
                pathname="/mosque/[id]/overrides"
                id={id!}
                label={t('overrides.manageButton')}
              />
              <QuickAction
                show={can(perms, 'team.read')}
                pathname="/mosque/[id]/team"
                id={id!}
                label={t('team.title')}
              />
              <QuickAction
                show={can(perms, 'events.read') || can(perms, 'events.write')}
                pathname="/mosque/[id]/events"
                id={id!}
                label={t('events.title')}
              />
              <QuickAction
                show={can(perms, 'announcements.read') || can(perms, 'announcements.write')}
                pathname="/mosque/[id]/announcements"
                id={id!}
                label={t('announcements.title')}
              />
              <QuickAction
                show={can(perms, 'insights.read')}
                pathname="/mosque/[id]/insights"
                id={id!}
                label={t('insights.title')}
              />
              <QuickAction
                show={can(perms, 'mosque.edit')}
                pathname="/mosque/[id]/branding"
                id={id!}
                label={t('branding.title')}
              />
              <QuickAction
                show={can(perms, 'mosque.edit')}
                pathname="/mosque/[id]/claim-code"
                id={id!}
                label={t('claim.generateCode.title')}
              />
            </Stack>
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}

function Kpi({
  label,
  value,
  theme,
}: {
  label: string;
  value: number;
  theme: ReturnType<typeof useUnistyles>['theme'];
}) {
  return (
    <View
      style={{
        flexGrow: 1,
        flexBasis: '30%',
        padding: theme.spacing.md,
        borderRadius: theme.radii.md,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
      }}
    >
      <Text variant="caption">{label}</Text>
      <Text variant="headingMd">{value}</Text>
    </View>
  );
}

function QuickAction({
  show,
  pathname,
  id,
  label,
}: {
  show: boolean;
  pathname:
    | '/mosque/[id]/iqamah'
    | '/mosque/[id]/overrides'
    | '/mosque/[id]/team'
    | '/mosque/[id]/events'
    | '/mosque/[id]/announcements'
    | '/mosque/[id]/branding'
    | '/mosque/[id]/insights'
    | '/mosque/[id]/claim-code';
  id: string;
  label: string;
}) {
  if (!show) return null;
  return (
    <Link href={{ pathname, params: { id } }} asChild>
      <Button label={label} variant="secondary" fullWidth />
    </Link>
  );
}

// Suppress unused-permission-type-import warning
export type _Perm = MosquePermission;
