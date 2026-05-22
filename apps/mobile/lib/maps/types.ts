export const DEFAULT_MAP_STYLE_URL =
  process.env.EXPO_PUBLIC_MAP_STYLE_URL ?? 'https://tiles.openfreemap.org/styles/liberty';

export type LatLng = { lat: number; lng: number };

export type MapPickerProps = {
  value: LatLng;
  onChange: (next: LatLng) => void;
  styleUrl?: string;
  initialZoom?: number;
};
