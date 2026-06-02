import geomagnetism from 'geomagnetism';

// Magnetic declination (the angle between magnetic and true north) using the
// World Magnetic Model bundled with `geomagnetism` (WMM2025, fully offline).
// A magnetic compass reads magnetic north; the qibla bearing is referenced to
// TRUE north, so when we only have a magnetic heading (e.g. Android, where
// expo-location's trueHeading is usually -1) we must add the declination:
//   trueHeading = magHeading + declination   (normalised to [0, 360)).
//
// Declination varies slowly across space, so we cache by ~0.5° grid cell to
// avoid recomputing the spherical-harmonic model on every heading sample.
const cache = new Map<string, number>();

export function magneticDeclination(lat: number, lng: number): number {
  const key = `${Math.round(lat * 2) / 2}:${Math.round(lng * 2) / 2}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  try {
    const info = geomagnetism.model().point([lat, lng]);
    const decl = typeof info.decl === 'number' && Number.isFinite(info.decl) ? info.decl : 0;
    cache.set(key, decl);
    return decl;
  } catch {
    return 0;
  }
}

// Convert a magnetic heading to a true-north heading for the given location.
export function magneticToTrue(magHeading: number, lat: number, lng: number): number {
  return (magHeading + magneticDeclination(lat, lng) + 360) % 360;
}
