import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AddMosqueProvider } from '@/hooks/use-add-mosque';

export default function AddMosqueLayout() {
  const { t } = useTranslation('mosque');
  return (
    <AddMosqueProvider>
      <Stack screenOptions={{ headerBackTitle: t('add.back') }}>
        <Stack.Screen name="index" options={{ title: t('add.stepLocation') }} />
        <Stack.Screen name="details" options={{ title: t('add.stepDetails') }} />
        <Stack.Screen name="photos" options={{ title: t('add.stepPhotos') }} />
        <Stack.Screen name="review" options={{ title: t('add.stepReview') }} />
      </Stack>
    </AddMosqueProvider>
  );
}
