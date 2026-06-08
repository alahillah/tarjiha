import { View } from 'react-native';

import { Text } from '@tarjiha/ui';

import { MediaThumb } from './MediaThumb';
import type { FeedAttachment } from '@/lib/feed';

interface Props {
  attachments: FeedAttachment[];
  onOpen?: (attachment: FeedAttachment) => void;
}

/**
 * Renders 1–4 media tiles for a question, answer or reply. A single item gets a
 * wide hero tile; multiples tile into a 2-column grid with a "+N" overlay when
 * there are more than four.
 */
export function AttachmentGrid({ attachments, onOpen }: Props) {
  if (!attachments || attachments.length === 0) return null;

  if (attachments.length === 1) {
    const a = attachments[0];
    return (
      <MediaThumb
        attachment={a}
        onPress={onOpen ? () => onOpen(a) : undefined}
        style={{ width: '100%', aspectRatio: 16 / 10 }}
      />
    );
  }

  const shown = attachments.slice(0, 4);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {shown.map((a, i) => (
        <View key={a.id} style={{ width: '48.5%', aspectRatio: 1 }}>
          <MediaThumb
            attachment={a}
            onPress={onOpen ? () => onOpen(a) : undefined}
            style={{ width: '100%', height: '100%' }}
          />
          {i === 3 && attachments.length > 4 ? (
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                borderRadius: 12,
                backgroundColor: 'rgba(0,0,0,0.5)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text variant="headingSm" style={{ color: '#fff' }}>
                +{attachments.length - 4}
              </Text>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}
