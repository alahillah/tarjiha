import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { supabase } from '@/lib/supabase';
import { applyGuestPrefsIfFresh, snapshotGuestPrefs } from '@/lib/account-linking';

const RESEND_COOLDOWN_SECONDS = 30;

export default function VerifyScreen() {
  const { t } = useTranslation('auth');
  const { theme } = useUnistyles();
  const params = useLocalSearchParams<{ email?: string; mode?: string }>();
  const email = (params.email ?? '').toString();
  // 'link' upgrades the current guest account in place (email_change OTP);
  // 'signin' is a normal sign-in (email OTP) into a separate account.
  const mode: 'link' | 'signin' = params.mode === 'link' ? 'link' : 'signin';

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const inputRef = useRef<TextInput | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  useEffect(() => {
    const id = setTimeout(() => inputRef.current?.focus(), 250);
    return () => clearTimeout(id);
  }, []);

  const handleVerify = useCallback(
    async (codeToVerify: string) => {
      if (codeToVerify.length !== 6) {
        setError(t('errors.invalidCode'));
        return;
      }
      setError(null);
      setIsSubmitting(true);
      try {
        // Capture guest prefs before a 'signin' switches the session, so we can
        // carry them onto a brand-new account. 'link' keeps the same uid, so
        // nothing to migrate.
        const snap = mode === 'signin' ? await snapshotGuestPrefs() : null;
        const { error: verifyError } = await supabase.auth.verifyOtp({
          email,
          token: codeToVerify,
          type: mode === 'link' ? 'email_change' : 'email',
        });
        if (verifyError) {
          if (verifyError.status === 429) setError(t('errors.rateLimited'));
          else setError(t('errors.wrongCode'));
          setCode('');
          return;
        }
        if (mode === 'signin') await applyGuestPrefsIfFresh(snap);
        // onAuthStateChange in AuthProvider will pick up the new session and
        // the root guard will redirect to (tabs).
        router.replace('/');
      } catch {
        setError(t('errors.network'));
      } finally {
        setIsSubmitting(false);
      }
    },
    [email, mode, t],
  );

  const handleCodeChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (error) setError(null);
    if (digits.length === 6) {
      void handleVerify(digits);
    }
  };

  const handleResend = useCallback(async () => {
    if (cooldown > 0 || !email) return;
    setError(null);
    // Re-trigger the same OTP type the flow started with: an email-change OTP
    // for the guest-linking path, a normal sign-in OTP otherwise.
    const { error: resendError } =
      mode === 'link'
        ? await supabase.auth.updateUser({ email })
        : await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (resendError) {
      setError(resendError.status === 429 ? t('errors.rateLimited') : t('errors.unknown'));
      return;
    }
    setCooldown(RESEND_COOLDOWN_SECONDS);
  }, [cooldown, email, mode, t]);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={{ flex: 1, paddingTop: 64 }}>
        <Box paddingX="lg" paddingY="xl" gap="xl" flex={1}>
          <Stack gap="sm">
            <Text variant="displayMd">{t('verify.title')}</Text>
            <Text variant="bodyMuted">{t('verify.subtitle', { email })}</Text>
          </Stack>

          <Stack gap="md">
            <Text variant="label">{t('verify.codeLabel')}</Text>
            <TextInput
              ref={inputRef}
              value={code}
              onChangeText={handleCodeChange}
              placeholder="000000"
              placeholderTextColor={theme.colors.textMuted}
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              editable={!isSubmitting}
              style={[
                styles.codeInput,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: error ? theme.colors.danger : theme.colors.border,
                  color: theme.colors.text,
                  borderRadius: theme.radii.md,
                  letterSpacing: 8,
                },
              ]}
            />
            {error ? (
              <Text variant="caption" color="danger">
                {error}
              </Text>
            ) : null}

            <Button
              label={t('signIn.verify')}
              onPress={() => handleVerify(code)}
              loading={isSubmitting}
              disabled={code.length !== 6}
              fullWidth
              size="lg"
            />
          </Stack>

          <Stack gap="sm" align="center">
            <Pressable
              onPress={handleResend}
              disabled={cooldown > 0}
              accessibilityRole="button"
              accessibilityState={{ disabled: cooldown > 0 }}
            >
              <Text variant="label" color={cooldown > 0 ? 'textMuted' : 'brand'}>
                {cooldown > 0 ? t('verify.resendIn', { seconds: cooldown }) : t('verify.resendCta')}
              </Text>
            </Pressable>
            <Pressable onPress={() => router.back()} accessibilityRole="button">
              <Text variant="caption" color="textMuted">
                {t('verify.changeEmail')}
              </Text>
            </Pressable>
          </Stack>
        </Box>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  codeInput: {
    borderWidth: 1,
    paddingHorizontal: 14,
    minHeight: 56,
    fontSize: 24,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
});
