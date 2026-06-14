import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';

/**
 * Client-side image compression run *before* upload. On the Supabase Free plan
 * every stored byte counts against a 1 GB cap and every view against a 10 GB/mo
 * egress budget, so we downscale + re-encode phone photos (often 4–12 MB at
 * 12–48 MP) down to feed-sized JPEGs (~150–400 KB). Supabase's on-the-fly image
 * transformation is a paid feature, so this has to happen on the device.
 *
 * Resizing only ever *downscales* and preserves aspect ratio by constraining the
 * long edge; small images (logos already under `maxEdge`) are left at their
 * native size and merely re-encoded.
 */
export interface CompressedImage {
  uri: string;
  width: number;
  height: number;
  sizeBytes: number;
  mime: 'image/jpeg';
}

export interface CompressImageOptions {
  /** Cap on the longer edge in pixels; the image is only ever shrunk to fit. */
  maxEdge?: number;
  /** JPEG quality, 0..1 (lower = smaller file). */
  quality?: number;
  /** Original pixel dimensions, when known (e.g. from an ImagePicker asset). */
  width?: number;
  height?: number;
}

/** Sensible presets per surface so call sites stay declarative. */
export const IMAGE_PRESETS = {
  /** Feed question/answer/reply photos. */
  feed: { maxEdge: 1600, quality: 0.7 },
  /** Mosque banner (wide hero). */
  banner: { maxEdge: 1600, quality: 0.75 },
  /** Mosque logo / avatar (small square). */
  logo: { maxEdge: 512, quality: 0.8 },
  /** Video poster thumbnails. */
  poster: { maxEdge: 720, quality: 0.6 },
  /** Evidence / document photos — readable but bounded. */
  evidence: { maxEdge: 2000, quality: 0.75 },
} as const;

export async function compressImage(
  uri: string,
  opts: CompressImageOptions = {},
): Promise<CompressedImage> {
  const { maxEdge = 1600, quality = 0.7 } = opts;
  let { width, height } = opts;

  // Resolve source dimensions when the caller didn't supply them, so we can
  // still downscale (the native ref exposes width/height without a disk write).
  if (!width || !height) {
    const probe = await ImageManipulator.manipulate(uri).renderAsync();
    width = probe.width;
    height = probe.height;
  }

  // Only resize when the source is larger than the cap, so we never upscale
  // (which would bloat a small logo); always preserve aspect ratio.
  let context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > maxEdge) {
    context = context.resize(width >= height ? { width: maxEdge } : { height: maxEdge });
  }

  const ref = await context.renderAsync();
  const out = await ref.saveAsync({ compress: quality, format: SaveFormat.JPEG });

  return {
    uri: out.uri,
    width: out.width,
    height: out.height,
    sizeBytes: new File(out.uri).size ?? 0,
    mime: 'image/jpeg',
  };
}
