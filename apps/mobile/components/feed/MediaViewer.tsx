import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { MaterialIcons } from '@expo/vector-icons';

import { getPublicMediaUrl, type FeedAttachment } from '@/lib/feed';

interface Props {
  attachment: FeedAttachment | null;
  onClose: () => void;
}

/** Video stage isolated so `useVideoPlayer` mounts/unmounts with the video. */
function VideoStage({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.play();
  });
  return (
    <VideoView
      player={player}
      style={{ width: '100%', height: '100%' }}
      contentFit="contain"
      nativeControls
      allowsFullscreen
    />
  );
}

/**
 * Full-screen media viewer. Images render contained on a dark backdrop (tap to
 * dismiss); videos play via expo-video with native controls.
 */
export function MediaViewer({ attachment, onClose }: Props) {
  const { t } = useTranslation('common');
  const insets = useSafeAreaInsets();
  const isVideo = attachment?.kind === 'video';
  const uri = attachment ? getPublicMediaUrl(attachment.storage_path) : null;

  return (
    <Modal
      visible={!!attachment}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.95)' }}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('actions.close')}
          style={{ position: 'absolute', top: insets.top + 8, right: 16, zIndex: 2, padding: 8 }}
        >
          <MaterialIcons name="close" size={30} color="#fff" />
        </Pressable>

        {attachment && uri ? (
          isVideo ? (
            <VideoStage key={attachment.id} uri={uri} />
          ) : (
            <Pressable style={{ flex: 1 }} onPress={onClose}>
              <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="contain" />
            </Pressable>
          )
        ) : null}
      </View>
    </Modal>
  );
}
