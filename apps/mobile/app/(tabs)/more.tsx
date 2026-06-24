import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, Switch, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { MenuRow, MenuSection } from '@/components/menu/MenuRow';
import { useAuth } from '@/hooks/use-auth';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useProfile } from '@/hooks/use-profile';
import { useMyMosques } from '@/hooks/use-my-mosques';
import { useThemePreference } from '@/hooks/use-theme-preference';
import { supabase } from '@/lib/supabase';
import { isStaff } from '@/lib/staff';
import { listMyTeamInvites } from '@/lib/permissions';
import { useSheikhProfile } from '@/hooks/use-feed';
import { updateSheikhAvailability } from '@/lib/feed';

const LANG_LABELS: Record<string, string> = {
  en: 'English',
  ar: 'العربية',
  ur: 'اردو',
};

export default function MoreScreen() {
  const { t, i18n } = useTranslation('more');
  const { t: tFeed } = useTranslation('feed');
  const { t: tAuth } = useTranslation('auth');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { isAuthenticated, requireAuth } = useRequireAuth();
  const { profile } = useProfile();
  const { mosques } = useMyMosques();
  const { preference: themePref } = useThemePreference();
  const { isSheikh, profile: sheikhProfile, refresh: refreshSheikh } = useSheikhProfile();

  const [staff, setStaff] = useState(false);
  const [inviteCount, setInviteCount] = useState(0);

  // Optimistic override while the availability RPC is in flight.
  const [availabilityOverride, setAvailabilityOverride] = useState<boolean | null>(null);
  const availableToAnswer =
    availabilityOverride ?? sheikhProfile?.available_to_answer ?? true;

  const toggleAvailability = useCallback(
    async (next: boolean) => {
      setAvailabilityOverride(next);
      try {
        await updateSheikhAvailability(next);
        await refreshSheikh();
      } catch {
        Alert.alert(tFeed('sheikh.availabilityError'));
      } finally {
        setAvailabilityOverride(null);
      }
    },
    [refreshSheikh, tFeed],
  );

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const [ok, invites] = await Promise.all([
          isStaff(user.id),
          listMyTeamInvites().catch(() => []),
        ]);
        if (!cancelled) {
          setStaff(ok);
          setInviteCount(invites.length);
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const signOut = useCallback(() => {
    Alert.alert(t('signOut.confirmTitle'), t('signOut.confirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('signOut.action'),
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut();
        },
      },
    ]);
  }, [t]);

  const displayName = profile?.display_name || user?.email || '—';
  const email = user?.email ?? undefined;
  const langLabel = LANG_LABELS[i18n.language] ?? i18n.language;
  const themeLabel = t(`appearance.${themePref}`);
  const appVersion =
    (Constants.expoConfig?.version as string | undefined) ?? '0.0.0';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 32 }}
    >
      {/* Top inset already comes from the ScrollView's contentContainerStyle —
          no extra top padding here so the title lines up with the Q&A feed. */}
      <Box paddingX="lg" paddingY="lg" gap="lg" style={{ paddingTop: 0 }}>
        <Stack gap="xs">
          <Text variant="displayMd">{t('title')}</Text>
          {isAuthenticated ? (
            <>
              <Text variant="bodyMuted">{displayName}</Text>
              {email && email !== displayName ? (
                <Text variant="caption" color="textMuted">
                  {email}
                </Text>
              ) : null}
            </>
          ) : (
            <Text variant="bodyMuted">{tAuth('gate.accountSubtitle')}</Text>
          )}
        </Stack>

        {!isAuthenticated ? (
          <Button
            label={tAuth('gate.account')}
            onPress={() => router.push('/(auth)/sign-in')}
            fullWidth
            size="lg"
          />
        ) : null}

        <MenuSection title={t('sections.account')}>
          <MenuRow
            icon="person"
            label={t('rows.profile')}
            hint={t('rows.profileHint')}
            onPress={() => router.push('/profile')}
            isFirst
          />
          <MenuRow
            icon="mosque"
            label={t('rows.myMosques')}
            trailing={mosques.length > 0 ? String(mosques.length) : undefined}
            onPress={() => requireAuth('myMosques', () => router.push('/my-mosques'))}
          />
          {inviteCount > 0 ? (
            <MenuRow
              icon="mail-outline"
              label={t('rows.invites')}
              trailing={String(inviteCount)}
              onPress={() => router.push('/invites')}
              isLast
            />
          ) : null}
        </MenuSection>

        <MenuSection title={t('sections.preferences')}>
          <MenuRow
            icon="notifications"
            label={t('rows.notifications')}
            hint={t('rows.notificationsHint')}
            onPress={() => router.push('/notifications')}
            isFirst
          />
          <MenuRow
            icon="language"
            label={t('rows.language')}
            trailing={langLabel}
            onPress={() => router.push('/language')}
          />
          <MenuRow
            icon="palette"
            label={t('rows.appearance')}
            trailing={themeLabel}
            onPress={() => router.push('/appearance')}
            isLast={!isAuthenticated}
          />
          {isAuthenticated ? (
            <MenuRow
              icon="block"
              label={t('rows.blockedUsersList')}
              onPress={() => router.push('/blocked-users')}
              isLast
            />
          ) : null}
        </MenuSection>

        <MenuSection title={t('sections.tools')}>
          <MenuRow
            icon="question-answer"
            label={t('rows.myQuestions')}
            onPress={() => requireAuth('myPosts', () => router.push('/feed/my-posts'))}
            isFirst
          />
          {isSheikh ? (
            <>
              <MenuRow
                icon="inbox"
                label={t('rows.sheikhQueue')}
                onPress={() => router.push('/feed/sheikh-queue')}
              />
              <MenuRow
                icon="event-available"
                label={tFeed('sheikh.availability')}
                hint={tFeed('sheikh.availabilityHint')}
                accessory={
                  <Switch
                    value={availableToAnswer}
                    onValueChange={toggleAvailability}
                    disabled={availabilityOverride !== null}
                    trackColor={{ false: theme.colors.border, true: theme.colors.brand }}
                  />
                }
              />
            </>
          ) : (
            <MenuRow
              icon="school"
              label={t('rows.applySheikh')}
              onPress={() => requireAuth('applySheikh', () => router.push('/sheikh/apply'))}
            />
          )}
          <MenuRow
            icon="explore"
            label={t('rows.qibla')}
            hint={t('rows.qiblaHint')}
            onPress={() => router.push('/qibla')}
            isLast={!staff}
          />
          {staff ? (
            <MenuRow
              icon="admin-panel-settings"
              label={t('rows.staff')}
              onPress={() => router.push('/staff')}
              isLast
            />
          ) : null}
        </MenuSection>

        <MenuSection title={t('sections.about')}>
          <MenuRow
            icon="info-outline"
            label={t('rows.version')}
            trailing={appVersion}
            isFirst
          />
          <MenuRow
            icon="music-note"
            label={t('rows.audioCredits', { defaultValue: 'Audio credits' })}
            onPress={() =>
              Alert.alert(
                t('rows.audioCredits', { defaultValue: 'Audio credits' }),
                'Adhkar recitation by Sheikh Sa\u2018id ibn Wahf al-Qahtani, sourced from hisnmuslim.com. Used for da\u2018wah / non-commercial purposes with attribution.',
              )
            }
            isLast
          />
        </MenuSection>

        {isAuthenticated ? (
          <View style={{ marginTop: 8 }}>
            <MenuRow
              icon="logout"
              label={t('signOut.action')}
              destructive
              onPress={signOut}
              isFirst
              isLast
            />
          </View>
        ) : null}
      </Box>
    </ScrollView>
  );
}
