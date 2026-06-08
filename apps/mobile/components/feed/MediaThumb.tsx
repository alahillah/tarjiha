import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { getPublicMediaUrl, type FeedMediaPreview } from '@/lib/feed';

interface Props {
  /** Any shape with kind/storage_path/poster_path — FeedAttachment or a preview. */
  attachment: FeedMediaPreview;
  /** Sizing is controlled by the caller (width + aspectRatio or height). */
  style?: ViewStyle;
  radius?: number;
  onPress?: () => void;
}

/**
 * A single image/video tile. Images render directly; videos show their poster
 * (falling back to the raw file) under a play badge. Full-screen playback is
 * handled by the caller via `onPress` (see MediaViewer).
 */
export function MediaThumb({ attachment, style, radius = 12, onPress }: Props) {
  const { theme } = useUnistyles();
  const isVideo = attachment.kind === 'video';
  const srcPath = isVideo
    ? (attachment.poster_path ?? attachment.storage_path)
    : attachment.storage_path;
  const uri = getPublicMediaUrl(srcPath);

  const inner = (
    <View
      style={[
        { borderRadius: radius, overflow: 'hidden', backgroundColor: theme.colors.surfaceMuted },
        style,
      ]}
    >
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      {isVideo ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: 'rgba(0,0,0,0.55)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="play-arrow" size={28} color="#fff" />
          </View>
        </View>
      ) : null}
    </View>
  );

  if (!onPress) return inner;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="imagebutton"
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      {inner}
    </Pressable>
  );
}
