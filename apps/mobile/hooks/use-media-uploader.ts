import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { useTranslation } from 'react-i18next';

import { uploadFeedMedia, type FeedAttachmentInput, type FeedAttachmentKind } from '@/lib/feed';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_VIDEO_MS = 60_000; // 60 s

export interface PendingMedia {
  key: string;
  localUri: string;
  kind: FeedAttachmentKind;
  status: 'uploading' | 'done' | 'error';
  attachment?: FeedAttachmentInput;
}

/**
 * Drives image/video attachment: pick from the library → validate size/length →
 * upload to the public feed-media bucket (plus a generated poster for videos).
 * Uploads happen on pick so the attachment payload is ready by submit time;
 * `uploading` lets the composer keep its submit button disabled until done.
 */
export function useMediaUploader(userId: string, max = 4) {
  const { t } = useTranslation('feed');
  const [items, setItems] = useState<PendingMedia[]>([]);

  const uploadOne = useCallback(
    async (key: string, asset: ImagePicker.ImagePickerAsset, kind: FeedAttachmentKind) => {
      try {
        const mime = asset.mimeType ?? (kind === 'video' ? 'video/mp4' : 'image/jpeg');
        const up = await uploadFeedMedia(userId, asset.uri, kind, mime);

        let posterPath: string | undefined;
        if (kind === 'video') {
          try {
            const { uri } = await VideoThumbnails.getThumbnailAsync(asset.uri, {
              time: 1000,
              quality: 0.7,
            });
            const poster = await uploadFeedMedia(userId, uri, 'image', 'image/jpeg');
            posterPath = poster.path;
          } catch {
            /* poster is best-effort */
          }
        }

        const attachment: FeedAttachmentInput = {
          kind,
          path: up.path,
          mime,
          width: asset.width ?? undefined,
          height: asset.height ?? undefined,
          duration_ms: kind === 'video' ? Math.round(asset.duration ?? 0) : undefined,
          poster_path: posterPath,
          size_bytes: asset.fileSize ?? undefined,
        };
        setItems((prev) =>
          prev.map((i) => (i.key === key ? { ...i, status: 'done', attachment } : i)),
        );
      } catch {
        setItems((prev) => prev.map((i) => (i.key === key ? { ...i, status: 'error' } : i)));
      }
    },
    [userId],
  );

  const pick = useCallback(async () => {
    const remaining = max - items.length;
    if (remaining <= 0) return;

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t('media.permissionTitle'), t('media.permissionBody'));
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 0.85,
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      videoMaxDuration: 60,
    });
    if (res.canceled) return;

    for (const asset of res.assets) {
      const kind: FeedAttachmentKind = asset.type === 'video' ? 'video' : 'image';
      if (kind === 'image' && (asset.fileSize ?? 0) > MAX_IMAGE_BYTES) {
        Alert.alert(t('media.tooLargeTitle'), t('media.imageTooLarge'));
        continue;
      }
      if (kind === 'video') {
        if ((asset.duration ?? 0) > MAX_VIDEO_MS) {
          Alert.alert(t('media.tooLargeTitle'), t('media.videoTooLong'));
          continue;
        }
        if ((asset.fileSize ?? 0) > MAX_VIDEO_BYTES) {
          Alert.alert(t('media.tooLargeTitle'), t('media.videoTooLarge'));
          continue;
        }
      }
      const key = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setItems((prev) => [...prev, { key, localUri: asset.uri, kind, status: 'uploading' }]);
      void uploadOne(key, asset, kind);
    }
  }, [items.length, max, t, uploadOne]);

  const remove = useCallback((key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const reset = useCallback(() => setItems([]), []);

  const attachments = items
    .filter((i) => i.status === 'done' && i.attachment)
    .map((i) => i.attachment as FeedAttachmentInput);
  const uploading = items.some((i) => i.status === 'uploading');

  return { items, pick, remove, reset, attachments, uploading };
}
