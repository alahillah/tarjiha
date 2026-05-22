import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { DEFAULT_MAP_STYLE_URL, type MapPickerProps } from './types';

export default function MapPicker({
  value,
  onChange,
  styleUrl = DEFAULT_MAP_STYLE_URL,
  initialZoom = 14,
}: MapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: styleUrl,
      center: [value.lng, value.lat],
      zoom: initialZoom,
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl(), 'top-right');

    const marker = new maplibregl.Marker({ draggable: true, color: '#1F8B4C' })
      .setLngLat([value.lng, value.lat])
      .addTo(map);
    markerRef.current = marker;

    marker.on('dragend', () => {
      const { lng, lat } = marker.getLngLat();
      onChangeRef.current({ lat, lng });
    });

    map.on('click', (e) => {
      marker.setLngLat(e.lngLat);
      onChangeRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
    });

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [styleUrl]);

  useEffect(() => {
    const marker = markerRef.current;
    const map = mapRef.current;
    if (!marker || !map) return;
    const { lng, lat } = marker.getLngLat();
    if (Math.abs(lat - value.lat) < 1e-9 && Math.abs(lng - value.lng) < 1e-9) return;
    marker.setLngLat([value.lng, value.lat]);
    map.flyTo({ center: [value.lng, value.lat] });
  }, [value.lat, value.lng]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%', minHeight: 320 }} />;
}
