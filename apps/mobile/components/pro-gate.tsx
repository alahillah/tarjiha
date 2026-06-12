import { ActivityIndicator, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';

import { isPro, useMosqueEntitlement, type ProFeature } from '@/lib/entitlements';
import { Paywall } from './paywall';

export function ProGate({
  mosqueId,
  feature,
  children,
}: {
  mosqueId: string | undefined;
  feature: ProFeature;
  children: React.ReactNode;
}) {
  const { theme } = useUnistyles();
  const { entitlement, loading } = useMosqueEntitlement(mosqueId);

  if (loading) {
    return (
      <View style={{ padding: theme.spacing.xl, alignItems: 'center' }}>
        <ActivityIndicator color={theme.colors.brand} />
      </View>
    );
  }
  if (!mosqueId) return null;
  if (!isPro(entitlement)) {
    return (
      <View style={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xl }}>
        <Paywall mosqueId={mosqueId} feature={feature} />
      </View>
    );
  }
  return <>{children}</>;
}
