import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Card, Stack, Text } from '@tarjiha/ui';
import { useAddMosque } from '@/hooks/use-add-mosque';
import { useAuth } from '@/hooks/use-auth';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { createMosque, setPrimaryPhoto, uploadMosquePhoto } from '@/lib/mosques';

export default function ReviewStep() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const { draft, reset } = useAddMosque();
  const { session } = useAuth();
  const { requireAuth } = useRequireAuth();
  const [submitting, setSubmitting] = useState(false);

  const userId = session?.user?.id;

  const handleSubmit = async () => {
    // Guests have an anonymous userId, so gate on a *real* account here too.
    if (!requireAuth('addMosque')) return;
    if (!userId) {
      Alert.alert(t('add.errors.notSignedIn'));
      return;
    }
    if (draft.lat == null || draft.lng == null) {
      Alert.alert(t('add.validation.locationRequired'));
      return;
    }
    setSubmitting(true);
    try {
      const { id } = await createMosque(
        {
          nameEn: draft.nameEn,
          nameAr: draft.nameAr,
          nameUr: draft.nameUr,
          descriptionEn: draft.descriptionEn,
          descriptionAr: draft.descriptionAr,
          descriptionUr: draft.descriptionUr,
          address: draft.address,
          city: draft.city,
          countryCode: draft.countryCode,
          lat: draft.lat,
          lng: draft.lng,
          timezone: draft.timezone,
          calcMethod: draft.calcMethod,
          asrSchool: draft.asrSchool,
          contactEmail: draft.contactEmail,
          contactPhone: draft.contactPhone,
          websiteUrl: draft.websiteUrl,
        },
        userId
      );

      if (draft.photos.length > 0) {
        const uploaded = await Promise.all(
          draft.photos.map((p, i) => uploadMosquePhoto(p, i, { userId, mosqueId: id }))
        );
        if (uploaded[0]) {
          await setPrimaryPhoto(id, uploaded[0].id);
        }
      }

      Alert.alert(t('add.successTitle'), t('add.successBody'), [
        {
          text: 'OK',
          onPress: () => {
            reset();
            router.replace('/');
          },
        },
      ]);
    } catch (e) {
      Alert.alert(t('add.errorTitle'), String((e as Error)?.message ?? e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingBottom: 64 }}
    >
      <Box paddingX="lg" paddingY="xl" gap="lg">
        <Text variant="bodyMuted">{t('add.reviewHelp')}</Text>

        <Card>
          <Stack gap="sm">
            <Text variant="label">{t('add.nameEn')}</Text>
            <Text variant="body">{draft.nameEn || '—'}</Text>
            {draft.nameAr ? <Text variant="body">{draft.nameAr}</Text> : null}
            {draft.nameUr ? <Text variant="body">{draft.nameUr}</Text> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap="sm">
            <Text variant="label">{t('add.stepLocation')}</Text>
            <Text variant="body">
              {draft.lat != null && draft.lng != null
                ? `${draft.lat.toFixed(6)}, ${draft.lng.toFixed(6)}`
                : t('add.noLocation')}
            </Text>
            {draft.address ? <Text variant="bodyMuted">{draft.address}</Text> : null}
            {draft.city || draft.countryCode ? (
              <Text variant="bodyMuted">{[draft.city, draft.countryCode].filter(Boolean).join(', ')}</Text>
            ) : null}
            <Text variant="caption" color="textMuted">{draft.timezone}</Text>
          </Stack>
        </Card>

        <Card>
          <Stack gap="sm">
            <Text variant="label">{t('add.calcMethod')}</Text>
            <Text variant="body">{t(`times.calcMethods.${draft.calcMethod}`, { defaultValue: draft.calcMethod })}</Text>
            <Text variant="label">{t('add.asrSchool')}</Text>
            <Text variant="body">{t(`times.asrSchools.${draft.asrSchool}`, { defaultValue: draft.asrSchool })}</Text>
          </Stack>
        </Card>

        {draft.photos.length > 0 ? (
          <Card>
            <Stack gap="sm">
              <Text variant="label">{t('add.stepPhotos')}</Text>
              <Text variant="body">{draft.photos.length}</Text>
            </Stack>
          </Card>
        ) : null}

        <View>
          <Button
            label={submitting ? t('add.submitting') : t('add.submit')}
            onPress={handleSubmit}
            loading={submitting}
            fullWidth
            size="lg"
          />
        </View>
      </Box>
    </ScrollView>
  );
}
