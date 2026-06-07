import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Button, Text } from '@tarjiha/ui';

interface Props {
  icon?: keyof typeof MaterialIcons.glyphMap;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  onPressCta?: () => void;
}

/**
 * Friendly empty state with a soft brand medallion, copy, and an optional CTA.
 * Used across the feed, "my questions", and the scholar queue.
 */
export function FeedEmptyState({ icon = 'forum', title, subtitle, ctaLabel, onPressCta }: Props) {
  const { theme } = useUnistyles();

  return (
    <View style={{ alignItems: 'center', paddingHorizontal: 32, paddingVertical: 64, gap: 8 }}>
      <View
        style={{
          width: 88,
          height: 88,
          borderRadius: 44,
          backgroundColor: theme.colors.brandSoft,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 8,
        }}
      >
        <MaterialIcons name={icon} size={40} color={theme.colors.brand} />
      </View>
      <Text variant="headingSm" align="center">
        {title}
      </Text>
      {subtitle ? (
        <Text variant="bodyMuted" align="center" style={{ maxWidth: 280 }}>
          {subtitle}
        </Text>
      ) : null}
      {ctaLabel && onPressCta ? (
        <View style={{ marginTop: 12 }}>
          <Button label={ctaLabel} onPress={onPressCta} />
        </View>
      ) : null}
    </View>
  );
}
