import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';
import MapPicker from '@/lib/maps/MapPicker';
import { useAddMosque } from '@/hooks/use-add-mosque';

// Sensible default centre (Kaaba) until we have a user location.
const DEFAULT_CENTER = { lat: 21.4225, lng: 39.8262 };

export default function LocationStep() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const { draft, patch } = useAddMosque();
  const [locating, setLocating] = useState(false);
  const [denied, setDenied] = useState(false);

  const current = {
    lat: draft.lat ?? DEFAULT_CENTER.lat,
    lng: draft.lng ?? DEFAULT_CENTER.lng,
  };

  const handleUseMyLocation = useCallback(async () => {
    setLocating(true);
    setDenied(false);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setDenied(true);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      patch({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch (e) {
      Alert.alert(t('add.errors.location'), String((e as Error)?.message ?? e));
    } finally {
      setLocating(false);
    }
  }, [patch]);

  // Auto-attempt on first mount if no value yet.
  useEffect(() => {
    if (draft.lat == null && draft.lng == null) {
      void handleUseMyLocation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNext = () => {
    if (draft.lat == null || draft.lng == null) {
      Alert.alert(t('add.validation.locationRequired'));
      return;
    }
    router.push('/add-mosque/details');
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, minHeight: 320 }}>
        <MapPicker value={current} onChange={({ lat, lng }) => patch({ lat, lng })} />
      </View>
      <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ paddingBottom: 24 }}>
        <Box padding="xl" gap="md">
          <Text variant="bodyMuted">{t('add.locationHelp')}</Text>

          {denied ? (
            <Text variant="caption" color="textMuted">
              {t('add.locationDenied')}
            </Text>
          ) : null}

          <Stack direction="row" gap="md">
            <View style={styles.coord}>
              <Text variant="caption" color="textMuted">{t('add.lat')}</Text>
              <Text variant="body">{draft.lat?.toFixed(6) ?? '—'}</Text>
            </View>
            <View style={styles.coord}>
              <Text variant="caption" color="textMuted">{t('add.lng')}</Text>
              <Text variant="body">{draft.lng?.toFixed(6) ?? '—'}</Text>
            </View>
          </Stack>

          <Button
            label={locating ? t('add.locating') : t('add.useMyLocation')}
            onPress={handleUseMyLocation}
            disabled={locating}
            variant="secondary"
            fullWidth
          />
          {locating ? <ActivityIndicator /> : null}

          <Button
            label={t('add.next')}
            onPress={handleNext}
            disabled={draft.lat == null}
            fullWidth
            size="lg"
          />
        </Box>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  coord: { flex: 1 },
});
