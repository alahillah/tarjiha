import { useState } from 'react';
import { ActivityIndicator, Alert, I18nManager, Pressable, ScrollView, View } from 'react-native';
import { Stack as NavStack, useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Card, Stack, Text } from '@tarjiha/ui';

import { useAuth } from '@/hooks/use-auth';
import { useMyMosques } from '@/hooks/use-my-mosques';
import { leaveMosque, pickLocalizedName } from '@/lib/mosques';

export default function MyMosquesScreen() {
  const { t, i18n } = useTranslation('more');
  const { theme } = useUnistyles();
  const router = useRouter();
  const { user } = useAuth();
  const { mosques, primary, isLoading, selectPrimary, refresh } = useMyMosques();
  const [busy, setBusy] = useState<string | null>(null);

  const onSetPrimary = async (id: string) => {
    setBusy(id);
    try {
      await selectPrimary(id);
    } catch (e) {
      Alert.alert(String((e as Error)?.message ?? e));
    } finally {
      setBusy(null);
    }
  };

  const onLeave = (id: string, name: string) => {
    Alert.alert(t('myMosques.leaveTitle'), t('myMosques.leaveMessage', { name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('myMosques.leaveAction'),
        style: 'destructive',
        onPress: async () => {
          if (!user) return;
          setBusy(id);
          try {
            await leaveMosque(id, user.id);
            await refresh();
          } catch (e) {
            Alert.alert(String((e as Error)?.message ?? e));
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('rows.myMosques'), headerShown: true }} />
      <Box paddingX="lg" paddingY="lg" gap="lg">
        {isLoading ? (
          <ActivityIndicator />
        ) : mosques.length === 0 ? (
          <Card>
            <Stack gap="md" align="center">
              <MaterialIcons name="mosque" size={32} color={theme.colors.textMuted} />
              <Text variant="body" align="center">
                {t('myMosques.empty')}
              </Text>
              <Button onPress={() => router.push('/(tabs)/explore')} label={t('myMosques.discover')} />
            </Stack>
          </Card>
        ) : (
          mosques.map((m) => {
            const name = pickLocalizedName(m.name, i18n.language) || '—';
            const isPrimary = primary?.id === m.id;
            const isBusy = busy === m.id;
            return (
              <Card key={m.id}>
                <Stack gap="sm">
                  <Pressable
                    onPress={() => router.push(`/mosque/${m.id}`)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text variant="headingSm">{name}</Text>
                      {m.city ? (
                        <Text variant="caption" color="textMuted">
                          {m.city}
                          {m.countryCode ? `, ${m.countryCode}` : ''}
                        </Text>
                      ) : null}
                    </View>
                    <MaterialIcons name={I18nManager.isRTL ? 'chevron-left' : 'chevron-right'} size={20} color={theme.colors.textMuted} />
                  </Pressable>

                  {isPrimary ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <MaterialIcons name="star" size={16} color={theme.colors.brand} />
                      <Text variant="caption" color="brand">
                        {t('myMosques.primary')}
                      </Text>
                    </View>
                  ) : null}

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {!isPrimary ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onPress={() => onSetPrimary(m.id)}
                        loading={isBusy}
                        disabled={isBusy}
                        label={t('myMosques.setPrimary')}
                      />
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      onPress={() => onLeave(m.id, name)}
                      disabled={isBusy}
                      label={t('myMosques.leave')}
                    />
                  </View>
                </Stack>
              </Card>
            );
          })
        )}
      </Box>
    </ScrollView>
  );
}
