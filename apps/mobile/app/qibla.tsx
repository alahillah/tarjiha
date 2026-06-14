import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Stack as NavStack } from 'expo-router';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Card, Stack, Text } from '@tarjiha/ui';

import { distanceToKaabaKm, qiblaBearing, toHijri } from '@tarjiha/core';

type Coords = { lat: number; lng: number };

const CACHED_COORDS_KEY = 'tarjiha:qibla:lastCoords';

type HeadingSample = { value: number; accuracy: number | null };

// Low-pass filter on circular heading values to remove jitter while keeping
// the response snappy. Uses unit-vector averaging so 359°/1° wraparound is
// handled correctly.
function blendHeading(prev: number | null, next: number, alpha: number): number {
  if (prev == null) return next;
  const pr = (prev * Math.PI) / 180;
  const nr = (next * Math.PI) / 180;
  const x = (1 - alpha) * Math.cos(pr) + alpha * Math.cos(nr);
  const y = (1 - alpha) * Math.sin(pr) + alpha * Math.sin(nr);
  const a = Math.atan2(y, x) * (180 / Math.PI);
  return (a + 360) % 360;
}

function useDeviceHeading(): HeadingSample | null {
  const [sample, setSample] = useState<HeadingSample | null>(null);
  const smoothed = useRef<number | null>(null);

  useEffect(() => {
    let mounted = true;
    const apply = (raw: number, accuracy: number | null) => {
      if (!mounted) return;
      smoothed.current = blendHeading(smoothed.current, raw, 0.25);
      setSample({ value: smoothed.current, accuracy });
    };

    if (Platform.OS === 'web') {
      const handler = (e: DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number }) => {
        if (typeof e.webkitCompassHeading === 'number') {
          apply(e.webkitCompassHeading, typeof e.webkitCompassAccuracy === 'number' ? e.webkitCompassAccuracy : null);
        } else if (typeof e.alpha === 'number') {
          // alpha: 0 when device top points to magnetic north, increases counter-clockwise.
          // Note: this is magnetic, not true; declination is not corrected on web.
          apply((360 - e.alpha) % 360, null);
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

    // Native: use expo-location's fused heading. It is tilt-compensated
    // (accelerometer + magnetometer/gyro) and exposes a true-north heading
    // when the OS can compute it, which matches qiblaBearing's reference frame.
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      try {
        sub = await Location.watchHeadingAsync((h) => {
          // trueHeading is -1 when unavailable (e.g., Android without GPS fix).
          const value = h.trueHeading != null && h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
          const acc = typeof h.accuracy === 'number' ? h.accuracy : null;
          apply(value, acc);
        });
      } catch {
        // Fall back to raw magnetometer if heading API isn't available.
        try {
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          const { Magnetometer } = require('expo-sensors') as typeof import('expo-sensors');
          Magnetometer.setUpdateInterval(100);
          const mag = Magnetometer.addListener(({ x, y }: { x: number; y: number }) => {
            let angle = Math.atan2(y, x) * (180 / Math.PI);
            angle = (450 - angle) % 360;
            apply(angle, null);
          });
          sub = { remove: () => mag.remove() } as Location.LocationSubscription;
        } catch {
          /* no compass available */
        }
      }
    })();

    return () => {
      mounted = false;
      sub?.remove();
    };
  }, []);

  return sample;
}

function CompassFace({
  qibla,
  heading,
}: {
  qibla: number;
  heading: HeadingSample | null;
}) {
  const { theme } = useUnistyles();
  // Rotate the whole compass so North (0°) points to the top of the screen.
  const faceRotation = heading != null ? -heading.value : 0;
  // The qibla marker is placed at angle `qibla` on the face (0 = N at top).
  const qiblaArrowRotation = qibla;
  const aligned =
    heading != null && Math.abs(((qibla - heading.value + 540) % 360) - 180) < 5;
  const size = 240;

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: theme.spacing.xl }}>
      <View style={{ width: size, height: size + 18, alignItems: 'center' }}>
        {/* Fixed "facing" pointer at 12 o'clock — your forward direction. Rotate
            the phone until the qibla needle swings up to meet it. Lights up the
            moment you're aligned. */}
        <View style={{ alignItems: 'center', zIndex: 2 }}>
          <View
            style={{
              width: 0,
              height: 0,
              borderLeftWidth: 9,
              borderRightWidth: 9,
              borderTopWidth: 14,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              borderTopColor: aligned ? theme.colors.brand : theme.colors.textMuted,
            }}
          />
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              marginTop: -1,
              backgroundColor: aligned ? theme.colors.brand : theme.colors.textMuted,
            }}
          />
        </View>

        <View
          style={{
            position: 'absolute',
            top: 18,
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 2,
            borderColor: aligned ? theme.colors.brand : theme.colors.border,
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
    </View>
  );
}

export default function QiblaScreen() {
  const { t, i18n } = useTranslation('qibla');
  const { theme } = useUnistyles();

  const [coords, setCoords] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const heading = useDeviceHeading();

  const requestLocation = useCallback(async () => {
    setLocating(true);
    setError(null);
    let usedCache = false;
    try {
      // 1) Show the cached fix immediately so the qibla works fully offline.
      try {
        const cached = await AsyncStorage.getItem(CACHED_COORDS_KEY);
        if (cached) {
          const parsed = JSON.parse(cached) as Coords;
          if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
            setCoords(parsed);
            usedCache = true;
          }
        }
      } catch {
        /* ignore cache errors */
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        // Permission denied is only fatal if we have no cached coords to fall back to.
        if (!usedCache) setPermissionDenied(true);
        return;
      }
      setPermissionDenied(false);

      // 2) Try the OS's last known fix — works without a network call.
      const last = await Location.getLastKnownPositionAsync({ maxAge: 24 * 60 * 60 * 1000 });
      if (last) {
        const next = { lat: last.coords.latitude, lng: last.coords.longitude };
        setCoords(next);
        usedCache = true;
        AsyncStorage.setItem(CACHED_COORDS_KEY, JSON.stringify(next)).catch(() => {});
      }

      // 3) Refresh with a fresh fix when possible. Doesn't block UI if we already have one.
      try {
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(next);
        AsyncStorage.setItem(CACHED_COORDS_KEY, JSON.stringify(next)).catch(() => {});
      } catch (e) {
        if (!usedCache) throw e;
      }
    } catch (e) {
      if (!usedCache) setError(e instanceof Error ? e.message : String(e));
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
    qibla != null &&
    heading != null &&
    Math.abs(((qibla - heading.value + 540) % 360) - 180) < 5;

  // A single success buzz the moment the needle locks onto the qibla, so the
  // user knows without watching the screen. Re-arms once they turn away.
  const wasAligned = useRef(false);
  useEffect(() => {
    if (aligned && !wasAligned.current) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    wasAligned.current = aligned;
  }, [aligned]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('title'), headerShown: true }} />
      <Box paddingX="lg" paddingY="xl" gap="md">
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

            {locating && !coords ? (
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
                  ) : heading.accuracy != null && heading.accuracy > 25 ? (
                    <Text variant="caption" color="textMuted">
                      {t('qibla.calibrate')}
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
