import { useCallback, useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  const insets = useSafeAreaInsets();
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
      // If we're currently a guest, link the email to the existing anonymous
      // account (same user id, so prefs/state carry over) via updateUser, which
      // sends an email-change OTP. If the email already belongs to an account
      // (or linking is unavailable), fall back to a normal sign-in into it.
      const { data: sessionData } = await supabase.auth.getSession();
      const isGuest = sessionData.session?.user?.is_anonymous === true;

      let mode: 'signin' | 'link' = 'signin';
      if (isGuest) {
        const { error: linkErr } = await supabase.auth.updateUser({ email: normalized });
        if (!linkErr) {
          mode = 'link';
        }
      }
      if (mode === 'signin') {
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          email: normalized,
          options: { shouldCreateUser: true },
        });
        if (otpErr) {
          if (otpErr.status === 429) setError(t('errors.rateLimited'));
          else setError(otpErr.message || t('errors.unknown'));
          return;
        }
      }
      router.push({ pathname: '/(auth)/verify', params: { email: normalized, mode } });
    } catch {
      setError(t('errors.network'));
    } finally {
      setIsSubmitting(false);
    }
  }, [email, t]);

  // The app already holds an anonymous (guest) session by the time this screen
  // is reached, so "continue as guest" simply dismisses the sign-in flow and
  // returns the user to browsing — never dead-ending them on a login wall.
  const handleContinueAsGuest = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);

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
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          paddingTop: insets.top + theme.spacing.xl,
          paddingBottom: insets.bottom + theme.spacing.xl,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Box paddingX="lg" gap="2xl">
          {/* Brand hero — the real two-tone app icon (ink square, cream ت,
              green dots). Never tint it; it flattens the identity. */}
          <Stack gap="lg" align="center">
            <View style={[styles.logoWrap, { backgroundColor: theme.colors.surface }]}>
              <Image
                source={require('@/assets/brand/tarjiha-app-icon-512.png')}
                style={styles.logo}
                resizeMode="cover"
              />
            </View>
            <Stack gap="xs" align="center">
              <Text variant="displayMd" align="center">
                {tCommon('appName')}
              </Text>
              <Text variant="bodyMuted" align="center">
                {tCommon('tagline')}
              </Text>
            </Stack>
          </Stack>

          <Stack gap="sm">
            <Text variant="headingMd">{t('signIn.title')}</Text>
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

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
              <Text variant="caption" color="textMuted">
                {t('terms.consent')}
              </Text>
              <Pressable
                onPress={() => Linking.openURL(t('terms.url'))}
                accessibilityRole="link"
              >
                <Text variant="caption" color="brand" style={{ textDecorationLine: 'underline' }}>
                  {t('terms.link')}
                </Text>
              </Pressable>
            </View>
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

          <Button
            label={t('signIn.continueAsGuest')}
            onPress={handleContinueAsGuest}
            variant="ghost"
            size="lg"
            fullWidth
          />
        </Box>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  logoWrap: {
    width: 88,
    height: 88,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    // Soft lift so the mark reads as the focal point of the screen.
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 6,
  },
  logo: {
    width: 88,
    height: 88,
    borderRadius: 24,
  },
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

