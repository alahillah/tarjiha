import { View } from 'react-native';
import {
  Camera,
  Map,
  Marker,
  type PressEvent,
} from '@maplibre/maplibre-react-native';
import type { NativeSyntheticEvent } from 'react-native';
import { DEFAULT_MAP_STYLE_URL, type MapPickerProps } from './types';

export default function MapPicker({
  value,
  onChange,
  styleUrl = DEFAULT_MAP_STYLE_URL,
  initialZoom = 14,
}: MapPickerProps) {
  const handlePress = (e: NativeSyntheticEvent<PressEvent>) => {
    const { lngLat } = e.nativeEvent;
    if (!lngLat) return;
    const [lng, lat] = lngLat;
    onChange({ lat, lng });
  };

  return (
    <View style={{ flex: 1, minHeight: 320 }}>
      <Map style={{ flex: 1 }} mapStyle={styleUrl} onPress={handlePress}>
        <Camera center={[value.lng, value.lat]} zoom={initialZoom} />
        <Marker id="mosque-pin" lngLat={[value.lng, value.lat]}>
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: '#1F8B4C',
              borderWidth: 3,
              borderColor: '#FFFFFF',
            }}
          />
        </Marker>
      </Map>
    </View>
  );
}
