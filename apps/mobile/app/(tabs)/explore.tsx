import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Link, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Box, Button, Card, Stack, Text } from '@tarjiha/ui';

import { fetchNearbyMosques, pickLocalizedName, type NearbyMosque } from '@/lib/mosques';
import { openDirectionsTo } from '@/lib/maps/directions';

type Coords = { lat: number; lng: number };
type Mode = 'find' | 'add';

const DEFAULT_RADIUS_M = 10_000;

function formatDistance(m: number, t: (key: string, opts: Record<string, unknown>) => string): string {
  if (m < 1000) return t('nearby.distanceM', { m: Math.round(m) });
  return t('nearby.distanceKm', { km: (m / 1000).toFixed(1) });
}

function PlanBadge({ tier }: { tier: NearbyMosque['plan_tier'] }) {
  const { theme } = useUnistyles();
  const { t } = useTranslation('mosque');
  if (tier === 'free') return null;
  const label = tier === 'pro' ? t('nearby.pro') : t('nearby.custom');
  return (
    <View
      style={{
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 999,
        backgroundColor: theme.colors.brand,
      }}
    >
      <Text variant="caption" style={{ color: theme.colors.textOnBrand }}>
        {label}
      </Text>
    </View>
  );
}

function VerifiedBadge({ status }: { status: NearbyMosque['claim_status'] }) {
  const { theme } = useUnistyles();
  const { t } = useTranslation('mosque');
  if (status !== 'verified') return null;
  return (
    <View
      style={{
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: theme.colors.brand,
      }}
    >
      <Text variant="caption" color="brand">
        {t('nearby.verified')}
      </Text>
    </View>
  );
}

export default function DiscoverScreen() {
  const { t, i18n } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [mode, setMode] = useState<Mode>('find');
  const [coords, setCoords] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [mosques, setMosques] = useState<NearbyMosque[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestLocation = useCallback(async () => {
    setLocating(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermissionDenied(true);
        return;
      }
      setPermissionDenied(false);
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch (e) {
      console.warn('location error', e);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLocating(false);
    }
  }, []);

  const load = useCallback(
    async (c: Coords) => {
      setLoading(true);
      setError(null);
      try {
        const rows = await fetchNearbyMosques({
          lat: c.lat,
          lng: c.lng,
          radiusM: DEFAULT_RADIUS_M,
          limit: 50,
        });
        setMosques(rows);
      } catch (e) {
        console.warn('nearby load error', e);
        setError(e instanceof Error ? e.message : String(e));
        if (Platform.OS !== 'web') {
          Alert.alert(t('nearby.error'));
        }
      } finally {
        setLoading(false);
      }
    },
    [t]
  );

  useEffect(() => {
    void requestLocation();
  }, [requestLocation]);

  useEffect(() => {
    if (coords) void load(coords);
  }, [coords, load]);

  const Segment = ({ value, label, icon }: { value: Mode; label: string; icon: 'search' | 'add-location-alt' }) => {
    const active = mode === value;
    return (
      <Pressable
        onPress={() => setMode(value)}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          paddingVertical: 10,
          borderRadius: 10,
          backgroundColor: active ? theme.colors.surface : 'transparent',
        }}
      >
        <MaterialIcons
          name={icon}
          size={18}
          color={active ? theme.colors.brand : theme.colors.textMuted}
        />
        <Text
          variant="label"
          style={{ color: active ? theme.colors.text : theme.colors.textMuted }}
        >
          {label}
        </Text>
      </Pressable>
    );
  };

  const renderHeader = () => (
    <Box paddingX="xl" paddingY="lg" gap="md">
      <Stack gap="xs">
        <Text variant="displayMd">{t('nearby.title')}</Text>
        <Text variant="bodyMuted">{t('nearby.subtitle')}</Text>
      </Stack>
      <View
        style={{
          flexDirection: 'row',
          padding: 4,
          borderRadius: 12,
          backgroundColor: theme.colors.brandSoft,
        }}
      >
        <Segment value="find" label={t('nearby.tabFind')} icon="search" />
        <Segment value="add" label={t('nearby.tabAdd')} icon="add-location-alt" />
      </View>
      {mode === 'find' ? (
        <>
          <View style={{ flexDirection: 'row', gap: theme.spacing.sm, flexWrap: 'wrap' }}>
            <Button
              label={locating ? t('nearby.locating') : t('nearby.useMyLocation')}
              variant="secondary"
              onPress={requestLocation}
              disabled={locating}
            />
            <Button
              label={t('nearby.refresh')}
              variant="ghost"
              onPress={() => coords && load(coords)}
              disabled={!coords || loading}
            />
          </View>
          {permissionDenied ? (
            <Text variant="bodyMuted" color="danger">
              {t('nearby.permissionDenied')}
            </Text>
          ) : null}
          {error && !loading ? (
            <Text variant="bodyMuted" color="danger">
              {error}
            </Text>
          ) : null}
        </>
      ) : null}
    </Box>
  );

  const renderAddPanel = () => (
    <Box paddingX="xl" paddingY="md" gap="md">
      <Card>
        <Stack gap="md">
          <Text variant="bodyMuted">{t('nearby.addIntro')}</Text>
          <Button
            label={t('nearby.addStart')}
            size="lg"
            fullWidth
            onPress={() => router.push('/add-mosque')}
          />
        </Stack>
      </Card>
    </Box>
  );

  const renderItem = ({ item }: { item: NearbyMosque }) => {
    const name = pickLocalizedName(item.name, i18n.language) || '—';
    const subtitleParts = [item.city, item.country_code].filter(Boolean) as string[];
    const hasCoords = item.lat != null && item.lng != null;
    return (
      <Link href={{ pathname: '/mosque/[id]', params: { id: item.id } }} asChild>
        <Pressable>
          <Box paddingX="xl" paddingY="sm">
            <Card>
              <Stack gap="sm">
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: theme.spacing.sm }}>
                  <Text variant="headingMd" style={{ flex: 1 }}>
                    {name}
                  </Text>
                  <Text variant="bodyMuted">{formatDistance(item.distance_m, t)}</Text>
                  {hasCoords ? (
                    <Pressable
                      onPress={() => {
                        void openDirectionsTo({
                          lat: item.lat as number,
                          lng: item.lng as number,
                          label: name,
                        });
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={t('nearby.directions')}
                      hitSlop={8}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: theme.colors.brandSoft,
                      }}
                    >
                      <MaterialIcons name="directions" size={20} color={theme.colors.brand} />
                    </Pressable>
                  ) : null}
                </View>
                {subtitleParts.length > 0 ? (
                  <Text variant="bodyMuted">{subtitleParts.join(' · ')}</Text>
                ) : null}
                <View style={{ flexDirection: 'row', gap: theme.spacing.xs }}>
                  <VerifiedBadge status={item.claim_status} />
                  <PlanBadge tier={item.plan_tier} />
                </View>
              </Stack>
            </Card>
          </Box>
        </Pressable>
      </Link>
    );
  };

  const renderEmpty = () => {
    if (loading || locating || !coords) return null;
    return (
      <Box padding="xl" gap="md">
        <Text variant="bodyMuted">
          {t('nearby.empty', { km: Math.round(DEFAULT_RADIUS_M / 1000) })}
        </Text>
        <Text variant="bodyMuted">{t('nearby.emptyHint')}</Text>
        <Link href="/add-mosque" asChild>
          <Button label={t('nearby.addCta')} />
        </Link>
      </Box>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <FlatList
        data={mode === 'find' ? mosques ?? [] : []}
        keyExtractor={(m) => m.id}
        renderItem={renderItem}
        ListHeaderComponent={
          <>
            {renderHeader()}
            {mode === 'add' ? renderAddPanel() : null}
          </>
        }
        ListEmptyComponent={mode === 'find' ? renderEmpty : null}
        ListFooterComponent={
          mode === 'find' && loading ? (
            <Box padding="xl">
              <ActivityIndicator color={theme.colors.brand} />
            </Box>
          ) : null
        }
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 64 }}
      />
    </View>
  );
}
