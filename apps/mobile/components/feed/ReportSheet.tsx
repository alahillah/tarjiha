import { useState } from 'react';
import { ActivityIndicator, Alert, I18nManager, Modal, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import { Text } from '@tarjiha/ui';

import { reportFeedContent, type FeedContentType, type FeedReportReason } from '@/lib/feed';

const REASONS: FeedReportReason[] = ['spam', 'offensive', 'misinformation', 'off_topic', 'other'];

interface Props {
  target: { type: FeedContentType; id: string } | null;
  onClose: () => void;
  onReported?: () => void;
}

/** Bottom-sheet reason picker. Submitting files the report and closes. */
export function ReportSheet({ target, onClose, onReported }: Props) {
  const { t } = useTranslation('feed');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const [submitting, setSubmitting] = useState<FeedReportReason | null>(null);

  const submit = async (reason: FeedReportReason) => {
    if (!target || submitting) return;
    setSubmitting(reason);
    try {
      await reportFeedContent(target.type, target.id, reason);
      onReported?.();
    } catch {
      // Closing silently would read as success — say it didn't go through.
      Alert.alert(t('report.failed'));
    } finally {
      setSubmitting(null);
      onClose();
    }
  };

  return (
    <Modal visible={!!target} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: theme.colors.overlay }} onPress={onClose} />
      <View
        style={{
          backgroundColor: theme.colors.background,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          paddingTop: 8,
          paddingBottom: insets.bottom + 16,
          paddingHorizontal: 20,
        }}
      >
        <View
          style={{
            alignSelf: 'center',
            width: 40,
            height: 4,
            borderRadius: 2,
            backgroundColor: theme.colors.border,
            marginBottom: 12,
          }}
        />
        <Text variant="headingSm" style={{ marginBottom: 2 }}>
          {t('report.title')}
        </Text>
        <Text variant="bodyMuted" style={{ marginBottom: 8 }}>
          {t('report.subtitle')}
        </Text>
        {REASONS.map((r) => (
          <Pressable
            key={r}
            onPress={() => submit(r)}
            disabled={!!submitting}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 14,
              borderTopWidth: 1,
              borderTopColor: theme.colors.border,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Text variant="body" style={{ flex: 1 }}>
              {t(`report.reasons.${r}`)}
            </Text>
            {submitting === r ? (
              <ActivityIndicator size="small" color={theme.colors.brand} />
            ) : (
              <MaterialIcons
                name={I18nManager.isRTL ? 'chevron-left' : 'chevron-right'}
                size={20}
                color={theme.colors.textMuted}
              />
            )}
          </Pressable>
        ))}
      </View>
    </Modal>
  );
}
