import { Modal, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import { Button, Text } from '@tarjiha/ui';

interface Props {
  visible: boolean;
  /** Resolved copy describing the gated action, e.g. "Sign in to ask a question." */
  message: string;
  onSignIn: () => void;
  onClose: () => void;
}

/**
 * Bottom-sheet shown when a guest taps a write/account action. Content stays
 * browsable behind it; the sheet only nudges the guest to sign in (or upgrade
 * their anonymous account) to continue. Mirrors the ReportSheet styling.
 */
export function AuthPromptSheet({ visible, message, onSignIn, onClose }: Props) {
  const { t } = useTranslation('auth');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: theme.colors.overlay }} onPress={onClose} />
      <View
        style={{
          backgroundColor: theme.colors.background,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          paddingTop: 8,
          paddingBottom: insets.bottom + 16,
          paddingHorizontal: 20,
          gap: 16,
        }}
      >
        <View
          style={{
            alignSelf: 'center',
            width: 40,
            height: 4,
            borderRadius: 2,
            backgroundColor: theme.colors.border,
          }}
        />
        <View style={{ alignItems: 'center', gap: 8 }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.colors.surface,
            }}
          >
            <MaterialIcons name="lock-outline" size={28} color={theme.colors.brand} />
          </View>
          <Text variant="headingSm" align="center">
            {t('gate.title')}
          </Text>
          <Text variant="bodyMuted" align="center">
            {message || t('gate.defaultMessage')}
          </Text>
        </View>
        <View style={{ gap: 8 }}>
          <Button label={t('gate.signIn')} onPress={onSignIn} fullWidth size="lg" />
          <Button label={t('gate.notNow')} onPress={onClose} variant="ghost" fullWidth />
        </View>
      </View>
    </Modal>
  );
}
