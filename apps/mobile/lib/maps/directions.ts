import { Linking, Platform } from 'react-native';

/**
 * Opens the device's native maps app with directions to the given coords.
 * iOS → Apple Maps. Android → Google Maps (or whichever maps app handles
 * the geo: intent). Web/fallback → Google Maps in browser.
 */
export async function openDirectionsTo(opts: {
  lat: number;
  lng: number;
  label?: string;
}): Promise<void> {
  const { lat, lng, label } = opts;
  const safeLabel = label ? encodeURIComponent(label) : '';

  const tryOpen = async (url: string): Promise<boolean> => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) return false;
      await Linking.openURL(url);
      return true;
    } catch {
      return false;
    }
  };

  if (Platform.OS === 'ios') {
    const apple = `maps://?daddr=${lat},${lng}${safeLabel ? `&q=${safeLabel}` : ''}`;
    if (await tryOpen(apple)) return;
  } else if (Platform.OS === 'android') {
    const geo = `geo:${lat},${lng}?q=${lat},${lng}${safeLabel ? `(${safeLabel})` : ''}`;
    if (await tryOpen(geo)) return;
  }

  const web = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  await Linking.openURL(web);
}
