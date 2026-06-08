import { useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Text } from '@tarjiha/ui';

import { useMediaUploader } from '@/hooks/use-media-uploader';
import type { FeedAttachmentInput } from '@/lib/feed';

interface Props {
  userId: string;
  /** Fires whenever the uploaded set or in-flight state changes. */
  onChange: (attachments: FeedAttachmentInput[], uploading: boolean) => void;
  max?: number;
  /** Compact (icon-only) attach control for the reply/comment composer. */
  compact?: boolean;
}

/**
 * Attach images/videos to a question, answer or reply. Uploads happen on pick
 * (see useMediaUploader); pending tiles show a spinner until ready. Remount with
 * a new `key` to clear it after a successful submit.
 */
export function MediaPickerRow({ userId, onChange, max = 4, compact }: Props) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const { items, pick, remove, attachments, uploading } = useMediaUploader(userId, max);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    onChangeRef.current(attachments, uploading);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  return (
    <View style={{ gap: 8 }}>
      {items.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {items.map((item) => (
            <View key={item.key} style={{ width: 64, height: 64 }}>
              {item.kind === 'image' ? (
                <Image
                  source={{ uri: item.localUri }}
                  style={{ width: '100%', height: '100%', borderRadius: 10 }}
                  contentFit="cover"
                />
              ) : (
                <View
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: 10,
                    backgroundColor: theme.colors.surfaceMuted,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MaterialIcons name="movie" size={24} color={theme.colors.textMuted} />
                </View>
              )}

              {item.status !== 'done' ? (
                <View
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    borderRadius: 10,
                    backgroundColor: 'rgba(0,0,0,0.4)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {item.status === 'uploading' ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <MaterialIcons name="error-outline" size={22} color="#fff" />
                  )}
                </View>
              ) : null}

              <Pressable
                onPress={() => remove(item.key)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('media.remove')}
                style={{ position: 'absolute', top: -7, right: -7 }}
              >
                <MaterialIcons name="cancel" size={20} color={theme.colors.text} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {items.length < max ? (
        <Pressable
          onPress={pick}
          accessibilityRole="button"
          accessibilityLabel={t('media.add')}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            alignSelf: 'flex-start',
            paddingVertical: compact ? 4 : 8,
            paddingHorizontal: compact ? 4 : 12,
            borderRadius: theme.radii.pill,
            backgroundColor: compact ? 'transparent' : theme.colors.surfaceMuted,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <MaterialIcons
            name="add-photo-alternate"
            size={compact ? 22 : 18}
            color={theme.colors.brand}
          />
          {compact ? null : (
            <Text variant="caption" color="brand" style={{ fontWeight: '700' }}>
              {t('media.add')}
            </Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}
