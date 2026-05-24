import { Linking, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import { checkoutUrl, type ProFeature } from '@/lib/entitlements';

export function Paywall({
  mosqueId,
  feature,
}: {
  mosqueId: string;
  feature: ProFeature;
}) {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();

  const featureLabel = t(`paywall.features.${feature}` as const);

  return (
    <Card>
      <Stack gap="md">
        <Stack gap="xs">
          <Text variant="caption">{t('paywall.eyebrow')}</Text>
          <Text variant="headingMd">{t('paywall.title', { feature: featureLabel })}</Text>
          <Text variant="bodyMuted">{t('paywall.subtitle')}</Text>
        </Stack>

        <View
          style={{
            gap: theme.spacing.xs,
            padding: theme.spacing.md,
            borderRadius: theme.radii.md,
            backgroundColor: theme.colors.surface,
            borderWidth: 1,
            borderColor: theme.colors.border,
          }}
        >
          <Text variant="label">{t('paywall.includes')}</Text>
          <Text variant="body">• {t('paywall.features.team')}</Text>
          <Text variant="body">• {t('paywall.features.overrides')}</Text>
          <Text variant="body">• {t('paywall.features.events')}</Text>
          <Text variant="body">• {t('paywall.features.announcements')}</Text>
          <Text variant="body">• {t('paywall.features.branding')}</Text>
          <Text variant="body">• {t('paywall.features.insights')}</Text>
        </View>

        <Stack gap="sm">
          <Button
            label={t('paywall.upgrade')}
            onPress={() => Linking.openURL(checkoutUrl('pro', mosqueId))}
            fullWidth
          />
          <Button
            label={t('paywall.contactSales')}
            variant="secondary"
            onPress={() => Linking.openURL(checkoutUrl('custom', mosqueId))}
            fullWidth
          />
        </Stack>
      </Stack>
    </Card>
  );
}
