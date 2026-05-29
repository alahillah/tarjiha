import { useEffect, useRef } from 'react';
import { Linking, Text, View } from 'react-native';
import MapView, { Marker, UrlTile, PROVIDER_DEFAULT, type Region } from 'react-native-maps';
import { DEFAULT_MAP_STYLE_URL, type MapPickerProps } from './types';

const ZOOM_DELTA: Record<number, number> = {};
function zoomToDelta(zoom: number) {
  if (ZOOM_DELTA[zoom]) return ZOOM_DELTA[zoom];
  const delta = 360 / Math.pow(2, zoom);
  ZOOM_DELTA[zoom] = delta;
  return delta;
}

export default function MapPicker({
  value,
  onChange,
  initialZoom = 14,
}: MapPickerProps) {
  const mapRef = useRef<MapView | null>(null);
  const lastValueRef = useRef(value);

  const initialRegion: Region = {
    latitude: value.lat,
    longitude: value.lng,
    latitudeDelta: zoomToDelta(initialZoom),
    longitudeDelta: zoomToDelta(initialZoom),
  };

  useEffect(() => {
    const last = lastValueRef.current;
    if (Math.abs(last.lat - value.lat) < 1e-9 && Math.abs(last.lng - value.lng) < 1e-9) return;
    lastValueRef.current = value;
    mapRef.current?.animateToRegion(
      {
        latitude: value.lat,
        longitude: value.lng,
        latitudeDelta: zoomToDelta(initialZoom),
        longitudeDelta: zoomToDelta(initialZoom),
      },
      300,
    );
  }, [value.lat, value.lng, initialZoom]);

  return (
    <View style={{ flex: 1, minHeight: 320, borderRadius: 16, overflow: 'hidden' }}>
      <MapView
        ref={mapRef}
        provider={PROVIDER_DEFAULT}
        style={{ flex: 1 }}
        initialRegion={initialRegion}
        onPress={(e) => {
          const { latitude, longitude } = e.nativeEvent.coordinate;
          onChange({ lat: latitude, lng: longitude });
        }}
      >
        <UrlTile
          urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maximumZ={19}
          flipY={false}
        />
        <Marker
          coordinate={{ latitude: value.lat, longitude: value.lng }}
          draggable
          onDragEnd={(e) => {
            const { latitude, longitude } = e.nativeEvent.coordinate;
            onChange({ lat: latitude, lng: longitude });
          }}
          pinColor="#1F8B4C"
        />
      </MapView>
      {/* OpenStreetMap tile usage policy requires visible attribution. */}
      <Text
        accessibilityRole="link"
        onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')}
        style={{
          position: 'absolute',
          bottom: 4,
          right: 6,
          fontSize: 10,
          color: '#1b1b1b',
          backgroundColor: 'rgba(255,255,255,0.7)',
          paddingHorizontal: 4,
          borderRadius: 4,
          overflow: 'hidden',
        }}
      >
        © OpenStreetMap contributors
      </Text>
    </View>
  );
}

// styleUrl is web-only (MapLibre GL JS). Acknowledge to satisfy the shared type.
void DEFAULT_MAP_STYLE_URL;
