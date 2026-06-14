import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { useTranslation } from 'react-i18next';

import { uploadFeedMedia, type FeedAttachmentInput, type FeedAttachmentKind } from '@/lib/feed';
import { compressImage, IMAGE_PRESETS } from '@/lib/media-compress';

const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB (Supabase Free per-file cap)
const MAX_VIDEO_MS = 60_000; // 60 s
// Images are downscaled + re-encoded before upload (see compressImage), so there
// is no original-size gate — a 12 MP photo compresses to ~150–400 KB regardless.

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
        let attachment: FeedAttachmentInput;

        if (kind === 'image') {
          // Downscale + re-encode before upload to stay within the Free-plan
          // storage/egress budget; width/height/size come from the result.
          const img = await compressImage(asset.uri, {
            ...IMAGE_PRESETS.feed,
            width: asset.width ?? undefined,
            height: asset.height ?? undefined,
          });
          const up = await uploadFeedMedia(userId, img.uri, 'image', img.mime);
          attachment = {
            kind: 'image',
            path: up.path,
            mime: img.mime,
            width: img.width,
            height: img.height,
            size_bytes: img.sizeBytes,
          };
        } else {
          const mime = asset.mimeType ?? 'video/mp4';
          const up = await uploadFeedMedia(userId, asset.uri, 'video', mime);

          let posterPath: string | undefined;
          try {
            const { uri } = await VideoThumbnails.getThumbnailAsync(asset.uri, {
              time: 1000,
              quality: 0.7,
            });
            const poster = await compressImage(uri, IMAGE_PRESETS.poster);
            const up2 = await uploadFeedMedia(userId, poster.uri, 'image', poster.mime);
            posterPath = up2.path;
          } catch {
            /* poster is best-effort */
          }

          attachment = {
            kind: 'video',
            path: up.path,
            mime,
            width: asset.width ?? undefined,
            height: asset.height ?? undefined,
            duration_ms: Math.round(asset.duration ?? 0),
            poster_path: posterPath,
            size_bytes: asset.fileSize ?? undefined,
          };
        }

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
