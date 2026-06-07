import { useCallback, useState } from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { useSheikhProfile } from '@/hooks/use-feed';
import { applySheikh } from '@/lib/feed';

export default function SheikhApplyScreen() {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile, isLoading } = useSheikhProfile();

  const [displayName, setDisplayName] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const inputStyle = {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: 12,
    color: theme.colors.text,
    padding: 14,
    fontSize: 15,
  };

  const submit = useCallback(async () => {
    if (!displayName.trim()) return;
    setSubmitting(true);
    try {
      const lang = (i18n.language?.slice(0, 2) || 'en') as 'en' | 'ar' | 'ur';
      await applySheikh(displayName.trim(), {
        [lang]: specialization.trim() || undefined,
      });
      Alert.alert(t('sheikh.applicationPending'));
      router.back();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }, [displayName, specialization, i18n.language, t, router]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <Text variant="bodyMuted">{t('loading')}</Text>
      </View>
    );
  }

  if (profile) {
    const isPending = profile.verification_status === 'pending';
    const isRejected = profile.verification_status === 'rejected';
    const isVerified = profile.verification_status === 'verified';

    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: theme.colors.background }}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      >
        <Box paddingX="xl" paddingY="lg" gap="lg" style={{ alignItems: 'center', paddingTop: 60 }}>
          <MaterialIcons
            name={isVerified ? 'verified' : isPending ? 'hourglass-top' : 'cancel'}
            size={60}
            color={isVerified ? theme.colors.brand : isPending ? '#F59E0B' : theme.colors.danger}
          />
          <Text variant="headingMd" style={{ textAlign: 'center' }}>
            {isVerified
              ? profile.display_name
              : isPending
                ? t('sheikh.applicationPending')
                : t('sheikh.applicationRejected')}
          </Text>
        </Box>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      keyboardShouldPersistTaps="handled"
    >
      <Box paddingX="xl" paddingY="lg" gap="lg">
        <Text variant="displayMd">{t('sheikh.apply')}</Text>

        <Stack gap="md">
          <Stack gap="xs">
            <Text variant="label">{t('sheikh.displayName')}</Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              style={inputStyle}
              maxLength={100}
            />
          </Stack>

          <Stack gap="xs">
            <Text variant="label">{t('sheikh.specialization')}</Text>
            <TextInput
              value={specialization}
              onChangeText={setSpecialization}
              placeholder={t('sheikh.specializationPlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              style={inputStyle}
              maxLength={200}
            />
          </Stack>

          <Button
            label={submitting ? t('post.submitting') : t('sheikh.submitApplication')}
            onPress={submit}
            disabled={submitting || !displayName.trim()}
          />
        </Stack>
      </Box>
    </ScrollView>
  );
}
