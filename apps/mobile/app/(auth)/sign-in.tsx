import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { supabase } from '@/lib/supabase';
import {
  SocialAuthCancelled,
  isAppleSignInAvailable,
  isGoogleSignInAvailable,
  signInWithApple,
  signInWithGoogle,
} from '@/lib/social-auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignInScreen() {
  const { t } = useTranslation('auth');
  const { t: tCommon } = useTranslation('common');
  const { theme } = useUnistyles();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [busyProvider, setBusyProvider] = useState<'google' | 'apple' | null>(null);
  const googleAvailable = isGoogleSignInAvailable();

  useEffect(() => {
    void isAppleSignInAvailable().then(setAppleAvailable);
  }, []);

  const handleSendCode = useCallback(async () => {
    const normalized = email.trim().toLowerCase();
    if (!EMAIL_RE.test(normalized)) {
      setError(t('errors.invalidEmail'));
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithOtp({
        email: normalized,
        options: { shouldCreateUser: true },
      });
      if (signInError) {
        if (signInError.status === 429) setError(t('errors.rateLimited'));
        else setError(signInError.message || t('errors.unknown'));
        return;
      }
      router.push({ pathname: '/(auth)/verify', params: { email: normalized } });
    } catch {
      setError(t('errors.network'));
    } finally {
      setIsSubmitting(false);
    }
  }, [email, t]);

  const handleSocial = useCallback(
    async (provider: 'google' | 'apple') => {
      setError(null);
      setBusyProvider(provider);
      try {
        if (provider === 'google') await signInWithGoogle();
        else await signInWithApple();
        // onAuthStateChange in AuthProvider will redirect.
      } catch (err) {
        if (err instanceof SocialAuthCancelled) return;
        setError(err instanceof Error ? err.message : t('errors.unknown'));
      } finally {
        setBusyProvider(null);
      }
    },
    [t],
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={{ flex: 1, paddingTop: 64 }}>
        <Box paddingX="lg" paddingY="xl" gap="xl" flex={1}>
          <Stack gap="sm">
            <Text variant="caption" color="brand">
              {tCommon('appName')}
            </Text>
            <Text variant="displayMd">{t('signIn.title')}</Text>
            <Text variant="bodyMuted">{t('signIn.subtitle')}</Text>
          </Stack>

          <Stack gap="md">
            <TextInput
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (error) setError(null);
              }}
              placeholder={t('signIn.emailPlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              inputMode="email"
              returnKeyType="go"
              onSubmitEditing={handleSendCode}
              editable={!isSubmitting}
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: error ? theme.colors.danger : theme.colors.border,
                  color: theme.colors.text,
                  fontSize: theme.fontSizes.md,
                  borderRadius: theme.radii.md,
                },
              ]}
            />
            {error ? (
              <Text variant="caption" color="danger">
                {error}
              </Text>
            ) : null}

            <Button
              label={t('signIn.sendCode')}
              onPress={handleSendCode}
              loading={isSubmitting}
              fullWidth
              size="lg"
            />
          </Stack>

          {(appleAvailable || googleAvailable) && (
            <Stack gap="md">
              <Stack direction="row" align="center" gap="md">
                <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
                <Text variant="caption" color="textMuted">
                  {tCommon('or') ?? 'or'}
                </Text>
                <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
              </Stack>

              {appleAvailable && (
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                  buttonStyle={
                    theme.name === 'dark'
                      ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                      : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
                  }
                  cornerRadius={theme.radii.md}
                  style={styles.appleButton}
                  onPress={() => handleSocial('apple')}
                />
              )}

              {googleAvailable && (
                <Button
                  label={t('signIn.continueWithGoogle')}
                  onPress={() => handleSocial('google')}
                  variant="secondary"
                  size="lg"
                  fullWidth
                  loading={busyProvider === 'google'}
                  disabled={busyProvider !== null}
                />
              )}
            </Stack>
          )}
        </Box>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    minHeight: 52,
    textAlign: 'left',
  },
  divider: {
    flex: 1,
    height: 1,
  },
  appleButton: {
    width: '100%',
    height: 52,
  },
});

