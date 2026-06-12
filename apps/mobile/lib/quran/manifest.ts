import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';

import { ensureDir, manifestFile, quranDir, tmpDir } from '@/lib/quran/paths';
import type { QuranManifest } from '@/lib/quran/types';

/**
 * Manifest lifecycle: a mutable manifest.json at the bucket root points at the
 * current immutable `v/<contentVersion>/…` bundle set. We keep the last good
 * copy on disk so everything works offline; refresh replaces it atomically.
 */

export const SUPPORTED_SCHEMA_VERSION = 1;

const META_KEY = '@tarjiha/quran/manifest-meta';

const CONTENT_BASE = process.env.EXPO_PUBLIC_QURAN_CONTENT_BASE;

export type ManifestMeta = {
  contentVersion: string;
  schemaVersion: number;
  fetchedAt: number;
  /** Remote schema is newer than this app supports — prompt for app update. */
  updateRequired?: boolean;
};

let cached: QuranManifest | null = null;

export function hasContentBase(): boolean {
  return !!CONTENT_BASE;
}

export function bundleUrl(manifest: QuranManifest, relativeFile: string): string {
  return `${CONTENT_BASE}/${manifest.base}/${relativeFile}`;
}

function isValidManifest(value: unknown): value is QuranManifest {
  const m = value as QuranManifest;
  return (
    !!m &&
    typeof m.schemaVersion === 'number' &&
    typeof m.contentVersion === 'string' &&
    typeof m.base === 'string' &&
    Array.isArray(m.chapters) &&
    m.chapters.length === 114 &&
    Array.isArray(m.translations) &&
    Array.isArray(m.reciters) &&
    Array.isArray(m.juzPages)
  );
}

/** Last good manifest from disk. Never touches the network. */
export async function getManifest(): Promise<QuranManifest | null> {
  if (cached) return cached;
  try {
    const file = manifestFile();
    if (!file.exists) return null;
    const parsed: unknown = JSON.parse(await file.text());
    if (!isValidManifest(parsed) || parsed.schemaVersion > SUPPORTED_SCHEMA_VERSION) return null;
    cached = parsed;
    return parsed;
  } catch {
    return null;
  }
}

export async function getManifestMeta(): Promise<ManifestMeta | null> {
  try {
    const raw = await AsyncStorage.getItem(META_KEY);
    return raw ? (JSON.parse(raw) as ManifestMeta) : null;
  } catch {
    return null;
  }
}

/**
 * Fetch the remote manifest and replace the local copy. If the remote schema
 * is newer than this app understands, the cached manifest is kept and
 * `updateRequired` is flagged in the stored meta.
 */
export async function refreshManifest(): Promise<QuranManifest | null> {
  if (!CONTENT_BASE) return getManifest();
  try {
    const res = await fetch(`${CONTENT_BASE}/manifest.json`, {
      headers: { accept: 'application/json' },
    });
    if (!res.ok) return getManifest();
    const parsed: unknown = await res.json();
    if (!isValidManifest(parsed)) return getManifest();

    if (parsed.schemaVersion > SUPPORTED_SCHEMA_VERSION) {
      const current = await getManifest();
      await AsyncStorage.setItem(
        META_KEY,
        JSON.stringify({
          contentVersion: current?.contentVersion ?? parsed.contentVersion,
          schemaVersion: parsed.schemaVersion,
          fetchedAt: Date.now(),
          updateRequired: true,
        } satisfies ManifestMeta),
      );
      return current;
    }

    ensureDir(quranDir());
    ensureDir(tmpDir());
    const tmp = new File(tmpDir(), 'manifest.json');
    try {
      if (tmp.exists) tmp.delete();
    } catch {
      // stale tmp file; overwrite below
    }
    tmp.write(JSON.stringify(parsed));
    const dest = manifestFile();
    try {
      if (dest.exists) dest.delete();
    } catch {
      // replaced below
    }
    tmp.move(dest);

    cached = parsed;
    await AsyncStorage.setItem(
      META_KEY,
      JSON.stringify({
        contentVersion: parsed.contentVersion,
        schemaVersion: parsed.schemaVersion,
        fetchedAt: Date.now(),
      } satisfies ManifestMeta),
    );
    return parsed;
  } catch {
    return getManifest();
  }
}
