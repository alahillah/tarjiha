import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';
import { Stack as NavStack, router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Button, Card, Stack, Text } from '@tarjiha/ui';

import {
  type SheikhApplication,
  type SheikhStatus,
  listSheikhApplications,
  staffReviewSheikh,
} from '@/lib/qa';
import { supabase } from '@/lib/supabase';
import { isStaff } from '@/lib/staff';

export default function StaffSheikhsScreen() {
  const { t } = useTranslation('qa');
  const { theme } = useUnistyles();
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [apps, setApps] = useState<SheikhApplication[]>([]);

  const refresh = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      router.back();
      return;
    }
    const ok = await isStaff(auth.user.id);
    setAllowed(ok);
    if (ok) setApps(await listSheikhApplications());
  }, []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          await refresh();
        } catch (e) {
          if (!cancelled) Alert.alert(String((e as Error)?.message ?? e));
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [refresh]),
  );

  const decide = async (userId: string, decision: SheikhStatus) => {
    try {
      await staffReviewSheikh(userId, decision);
      await refresh();
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={theme.colors.brand} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('staff.reviewTitle'), headerShown: true }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.xl, gap: theme.spacing.md }}>
        {!allowed ? (
          <Text variant="bodyMuted">{t('staff.noApplications')}</Text>
        ) : apps.length === 0 ? (
          <Text variant="bodyMuted">{t('staff.noApplications')}</Text>
        ) : (
          apps.map((a) => (
            <Card key={a.user_id}>
              <Stack gap="xs">
                <Text variant="headingSm">{a.display_name}</Text>
                {a.qualifications ? <Text>{a.qualifications}</Text> : null}
                {a.bio ? <Text variant="bodyMuted">{a.bio}</Text> : null}
                {a.ijazah_url ? <Text variant="caption">{a.ijazah_url}</Text> : null}
                {a.madhhab ? (
                  <Text variant="caption">{a.madhhab}</Text>
                ) : a.approach ? (
                  <Text variant="caption">
                    {t('sheikh.approachLabel')}: {a.approach}
                  </Text>
                ) : null}
                <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                  <Button label={t('staff.approve')} onPress={() => decide(a.user_id, 'verified')} />
                  <Button
                    label={t('staff.reject')}
                    variant="ghost"
                    onPress={() => decide(a.user_id, 'rejected')}
                  />
                  <Button
                    label={t('staff.suspend')}
                    variant="ghost"
                    onPress={() => decide(a.user_id, 'suspended')}
                  />
                </View>
              </Stack>
            </Card>
          ))
        )}
      </ScrollView>
    </View>
  );
}
