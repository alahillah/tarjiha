import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';
import { useAddMosque } from '@/hooks/use-add-mosque';
import { compressImage, IMAGE_PRESETS } from '@/lib/media-compress';

const MAX_PHOTOS = 5;

export default function PhotosStep() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const { draft, patch } = useAddMosque();
  const [picking, setPicking] = useState(false);

  const handlePick = async () => {
    setPicking(true);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          t('add.errors.photosPermissionTitle'),
          perm.canAskAgain
            ? t('add.errors.photosPermission')
            : t('add.errors.photosPermissionSettings'),
        );
        return;
      }
      const slotsLeft = MAX_PHOTOS - draft.photos.length;
      if (slotsLeft <= 0) {
        Alert.alert(t('add.errors.photosFull', { max: MAX_PHOTOS }));
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.85,
        selectionLimit: slotsLeft,
      });
      if (result.canceled) return;
      // Compress each pick before storing it in the draft so the preview and the
      // eventual upload both use the lighter JPEG (Free-plan storage/egress).
      const added = await Promise.all(
        result.assets.map(async (a) => {
          const img = await compressImage(a.uri, {
            ...IMAGE_PRESETS.feed,
            width: a.width ?? undefined,
            height: a.height ?? undefined,
          });
          return { uri: img.uri, mimeType: img.mime, fileName: null };
        }),
      );
      patch({ photos: [...draft.photos, ...added].slice(0, MAX_PHOTOS) });
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setPicking(false);
    }
  };

  const removeAt = (idx: number) => {
    patch({ photos: draft.photos.filter((_, i) => i !== idx) });
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <Box paddingX="lg" paddingY="xl" gap="lg">
        <Text variant="bodyMuted">{t('add.photosHelp')}</Text>

        <Stack direction="row" gap="md" style={styles.grid}>
          {draft.photos.map((p, idx) => (
            <View key={`${p.uri}-${idx}`} style={styles.tile}>
              <Image source={{ uri: p.uri }} style={styles.thumb} />
              <Pressable
                onPress={() => removeAt(idx)}
                style={[
                  styles.removeBtn,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                ]}
                accessibilityLabel={t('add.remove')}
              >
                <Text variant="caption">{t('add.remove')}</Text>
              </Pressable>
            </View>
          ))}
        </Stack>

        <Button
          label={t('add.pickPhotos')}
          onPress={handlePick}
          disabled={picking || draft.photos.length >= MAX_PHOTOS}
          variant="secondary"
          fullWidth
        />

        <Button
          label={t('add.next')}
          onPress={() => router.push('/add-mosque/review')}
          fullWidth
          size="lg"
        />
      </Box>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grid: { flexWrap: 'wrap' },
  tile: { width: 96 },
  thumb: { width: 96, height: 96, borderRadius: 12 },
  removeBtn: {
    marginTop: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
  },
});
