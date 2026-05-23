import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Stack as NavStack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Card, Stack, Text } from '@tarjiha/ui';

import { distanceToKaabaKm, qiblaBearing, toHijri } from '@tarjiha/core';

type Coords = { lat: number; lng: number };

function useDeviceHeading(): number | null {
  const [heading, setHeading] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;

    if (Platform.OS === 'web') {
      // Web: DeviceOrientationEvent (best-effort; permission required on iOS Safari).
      const handler = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => {
        if (!mounted) return;
        if (typeof e.webkitCompassHeading === 'number') {
          setHeading(e.webkitCompassHeading); // already 0=N, clockwise
        } else if (typeof e.alpha === 'number') {
          // alpha: 0 when device top points to magnetic north, increases counter-clockwise
          setHeading((360 - e.alpha) % 360);
        }
      };
      if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
        window.addEventListener('deviceorientationabsolute', handler as EventListener);
        window.addEventListener('deviceorientation', handler as EventListener);
      }
      return () => {
        mounted = false;
        if (typeof window !== 'undefined') {
          window.removeEventListener('deviceorientationabsolute', handler as EventListener);
          window.removeEventListener('deviceorientation', handler as EventListener);
        }
      };
    }

    // Native only: lazy-require so web bundling (where expo-sensors has no Magnetometer) doesn't crash.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Magnetometer } = require('expo-sensors') as typeof import('expo-sensors');
    Magnetometer.setUpdateInterval(120);
    const sub = Magnetometer.addListener(({ x, y }: { x: number; y: number }) => {
      if (!mounted) return;
      // Heading from magnetometer, assuming device held flat with screen up.
      let angle = Math.atan2(y, x) * (180 / Math.PI);
      angle = (450 - angle) % 360; // rotate so 0 = magnetic north, clockwise
      setHeading(angle);
    });
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  return heading;
}

function CompassFace({
  qibla,
  heading,
}: {
  qibla: number;
  heading: number | null;
}) {
  const { theme } = useUnistyles();
  // Rotate the whole compass so North (0°) points to the top of the screen.
  const faceRotation = heading != null ? -heading : 0;
  // The qibla marker is placed at angle `qibla` on the face (0 = N at top).
  const qiblaArrowRotation = qibla;
  const aligned = heading != null && Math.abs(((qibla - heading + 540) % 360) - 180) < 5;
  const size = 240;

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: theme.spacing.xl }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ rotate: `${faceRotation}deg` }],
        }}
      >
        {/* Cardinal labels */}
        {[
          { label: 'N', rot: 0, color: theme.colors.danger },
          { label: 'E', rot: 90, color: theme.colors.textMuted },
          { label: 'S', rot: 180, color: theme.colors.textMuted },
          { label: 'W', rot: 270, color: theme.colors.textMuted },
        ].map((c) => (
          <View
            key={c.label}
            style={{
              position: 'absolute',
              width: size,
              height: size,
              alignItems: 'center',
              transform: [{ rotate: `${c.rot}deg` }],
            }}
          >
            <Text variant="label" style={{ color: c.color, marginTop: 6 }}>
              {c.label}
            </Text>
          </View>
        ))}

        {/* Qibla arrow */}
        <View
          style={{
            position: 'absolute',
            width: size,
            height: size,
            alignItems: 'center',
            transform: [{ rotate: `${qiblaArrowRotation}deg` }],
          }}
        >
          <View
            style={{
              width: 0,
              height: 0,
              borderLeftWidth: 16,
              borderRightWidth: 16,
              borderBottomWidth: size / 2 - 12,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              borderBottomColor: aligned ? theme.colors.brand : theme.colors.accent,
              marginTop: 12,
            }}
          />
          <View
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              backgroundColor: aligned ? theme.colors.brand : theme.colors.accent,
              marginTop: -2,
            }}
          />
        </View>
      </View>
    </View>
  );
}

export default function QiblaScreen() {
  const { t, i18n } = useTranslation('qibla');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();

  const [coords, setCoords] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const heading = useDeviceHeading();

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
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLocating(false);
    }
  }, []);

  useEffect(() => {
    void requestLocation();
  }, [requestLocation]);

  const qibla = coords ? qiblaBearing(coords.lat, coords.lng) : null;
  const distance = coords ? distanceToKaabaKm(coords.lat, coords.lng) : null;

  const hijri = useMemo(() => toHijri(new Date(), i18n.language), [i18n.language]);

  const aligned =
    qibla != null && heading != null && Math.abs(((qibla - heading + 540) % 360) - 180) < 5;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: insets.top + 8 }}>
      <NavStack.Screen options={{ title: t('title'), headerShown: false }} />
      <Box padding="xl" gap="md">
        <Stack gap="xs">
          <Text variant="displayMd">{t('title')}</Text>
        </Stack>

        <Card>
          <Stack gap="xs">
            <Text variant="label" color="textMuted">
              {t('hijri.title')}
            </Text>
            <Text variant="headingMd">
              {t('hijri.format', {
                day: hijri.day,
                monthName: hijri.monthName,
                year: hijri.year,
              })}
            </Text>
          </Stack>
        </Card>

        <Card>
          <Stack gap="sm">
            <Stack gap="xs">
              <Text variant="headingLg">{t('qibla.title')}</Text>
              <Text variant="bodyMuted">{t('qibla.subtitle')}</Text>
            </Stack>

            {locating ? (
              <ActivityIndicator color={theme.colors.brand} />
            ) : permissionDenied ? (
              <Stack gap="sm">
                <Text color="danger">{t('qibla.needLocation')}</Text>
                <Button label={t('qibla.grantLocation')} onPress={requestLocation} />
              </Stack>
            ) : error ? (
              <Text color="danger">{error}</Text>
            ) : coords && qibla != null && distance != null ? (
              <>
                <CompassFace qibla={qibla} heading={heading} />

                <Stack gap="xs">
                  <Text variant="headingMd" color={aligned ? 'brand' : 'text'}>
                    {aligned ? t('qibla.facing') : t('qibla.rotate')}
                  </Text>
                  <Text variant="bodyMuted">
                    {t('qibla.bearing')}: {Math.round(qibla)}°
                  </Text>
                  <Text variant="bodyMuted">
                    {t('qibla.distance')}:{' '}
                    {t('qibla.km', { value: Math.round(distance).toLocaleString(i18n.language) })}
                  </Text>
                  {heading == null ? (
                    <Text variant="caption" color="textMuted">
                      {Platform.OS === 'web' ? t('qibla.webNote') : t('qibla.needCompass')}
                    </Text>
                  ) : null}
                </Stack>
              </>
            ) : null}
          </Stack>
        </Card>
      </Box>
    </View>
  );
}
