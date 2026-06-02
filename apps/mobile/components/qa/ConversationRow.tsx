import { Pressable, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Text } from '@tarjiha/ui';

import { formatDate, formatDateTime } from '@/lib/datetime';

function initials(source: string): string {
  const parts = source.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '؟';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function threadTime(iso: string, locale: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return formatDateTime(iso, locale, { hour: '2-digit', minute: '2-digit' });
  }
  const diffDays = (now.getTime() - d.getTime()) / 86_400_000;
  if (diffDays < 7) {
    return formatDate(iso, locale, { weekday: 'short' });
  }
  return formatDate(iso, locale, { day: 'numeric', month: 'short' });
}

export type ConversationRowProps = {
  title: string;
  avatarText: string;
  timestamp: string;
  snippet?: string | null;
  isAnswer?: boolean;
  attachmentType?: string | null;
  statusLabel?: string | null;
  accent?: boolean;
  onPress: () => void;
};

export function ConversationRow({
  title,
  avatarText,
  timestamp,
  snippet,
  isAnswer,
  attachmentType,
  statusLabel,
  accent,
  onPress,
}: ConversationRowProps) {
  const { t, i18n } = useTranslation('qa');
  const { theme } = useUnistyles();

  const attachmentIcon =
    attachmentType === 'image'
      ? 'image'
      : attachmentType === 'audio'
        ? 'mic'
        : attachmentType === 'file'
          ? 'attach-file'
          : null;

  const previewText =
    snippet && snippet.trim().length > 0
      ? snippet
      : attachmentType
        ? t(`thread.attach.${attachmentType}`)
        : t('inbox.noMessages');

  return (
    <Pressable onPress={onPress}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
          paddingHorizontal: theme.spacing.xs,
        }}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: theme.colors.brandSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label" style={{ color: theme.colors.brandStrong }}>
            {initials(avatarText)}
          </Text>
        </View>

        <View style={{ flex: 1, gap: 2 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: theme.spacing.sm,
            }}
          >
            <Text variant="label" numberOfLines={1} style={{ flex: 1 }}>
              {title}
            </Text>
            <Text variant="caption" style={{ color: theme.colors.textMuted }}>
              {threadTime(timestamp, i18n.language)}
            </Text>
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
            }}
          >
            {isAnswer ? (
              <MaterialIcons
                name="verified"
                size={13}
                color={theme.colors.brandStrong}
              />
            ) : null}
            {attachmentIcon ? (
              <MaterialIcons
                name={attachmentIcon}
                size={13}
                color={theme.colors.textMuted}
              />
            ) : null}
            <Text
              variant="caption"
              numberOfLines={1}
              style={{ flex: 1, color: theme.colors.textMuted }}
            >
              {previewText}
            </Text>
            {statusLabel ? (
              <View
                style={{
                  paddingHorizontal: theme.spacing.sm,
                  paddingVertical: 2,
                  borderRadius: theme.radii.xl,
                  backgroundColor: accent
                    ? theme.colors.brand
                    : theme.colors.surfaceMuted,
                }}
              >
                <Text
                  variant="caption"
                  style={{
                    color: accent ? theme.colors.surface : theme.colors.textMuted,
                  }}
                >
                  {statusLabel}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </Pressable>
  );
}
