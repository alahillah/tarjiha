import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';

import {
  invalidateAll,
  invalidateChapter,
  invalidateSegments,
  invalidateTranslation,
} from '@/lib/quran/content-store';
import { bundleUrl, getManifest } from '@/lib/quran/manifest';
import {
  audioDir,
  audioFile,
  chapterFile,
  ensureDir,
  pad3,
  quranDir,
  segmentsDir,
  segmentsFile,
  textDir,
  tmpDir,
  translationFile,
  translationsDir,
} from '@/lib/quran/paths';
import type { QuranManifest } from '@/lib/quran/types';

/**
 * Sequential download queue for Quran content. Module-level singleton — UI
 * subscribes via useSyncExternalStore (see hooks/use-quran-downloads.ts).
 *
 * Every file is downloaded into tmp/, integrity-checked (sha256 for JSON,
 * byte size for audio), then atomically moved into place, so a killed app or
 * dropped connection can never leave a corrupt bundle. Re-enqueueing skips
 * files that already pass the size check, which makes "download all" resume
 * for free.
 */

export type DownloadJob =
  | { kind: 'chapter'; id: number }
  | { kind: 'translation'; key: string }
  | { kind: 'segments'; reciter: string }
  | { kind: 'audio'; reciter: string; surah: number };

export type DownloadJobId = string;

export function jobId(job: DownloadJob): DownloadJobId {
  switch (job.kind) {
    case 'chapter':
      return `chapter:${job.id}`;
    case 'translation':
      return `translation:${job.key}`;
    case 'segments':
      return `segments:${job.reciter}`;
    case 'audio':
      return `audio:${job.reciter}:${job.surah}`;
  }
}

export type DownloadState = {
  pending: DownloadJob[];
  active: { job: DownloadJob; receivedBytes: number; totalBytes: number } | null;
  errors: Record<DownloadJobId, string>;
  /** Monotonic counter bumped on every completed job (UI refresh token). */
  completions: number;
};

const CONTENT_VERSION_KEY = '@tarjiha/quran/content-version';

/** Keep this much headroom free when pre-flighting bulk audio downloads. */
const DISK_HEADROOM_BYTES = 500 * 1024 * 1024;

let state: DownloadState = { pending: [], active: null, errors: {}, completions: 0 };
const listeners = new Set<() => void>();
let running = false;
let cancelRequested = false;
let activeResumable: LegacyFileSystem.DownloadResumable | null = null;
let swept = false;

function notify() {
  for (const listener of listeners) listener();
}

function setState(next: Partial<DownloadState>) {
  state = { ...state, ...next };
  notify();
}

export function subscribeDownloads(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDownloadState(): DownloadState {
  return state;
}

/** Remove leftover partial downloads from a previous crash. Runs once. */
export function sweepTmp() {
  if (swept) return;
  swept = true;
  try {
    const dir = tmpDir();
    if (dir.exists) dir.delete();
  } catch {
    // best effort
  }
}

function fileForJob(job: DownloadJob): File {
  switch (job.kind) {
    case 'chapter':
      return chapterFile(job.id);
    case 'translation':
      return translationFile(job.key);
    case 'segments':
      return segmentsFile(job.reciter);
    case 'audio':
      return audioFile(job.reciter, job.surah);
  }
}

function remoteFor(
  manifest: QuranManifest,
  job: DownloadJob,
): { url: string; bytes: number; sha256: string | null } | null {
  switch (job.kind) {
    case 'chapter': {
      const c = manifest.chapters.find((x) => x.id === job.id);
      return c ? { url: bundleUrl(manifest, c.file), bytes: c.bytes, sha256: c.sha256 } : null;
    }
    case 'translation': {
      const t = manifest.translations.find((x) => x.key === job.key);
      return t ? { url: bundleUrl(manifest, t.file), bytes: t.bytes, sha256: t.sha256 } : null;
    }
    case 'segments': {
      const r = manifest.reciters.find((x) => x.key === job.reciter);
      return r
        ? {
            url: bundleUrl(manifest, r.segmentsFile),
            bytes: r.segmentsBytes,
            sha256: r.segmentsSha256,
          }
        : null;
    }
    case 'audio': {
      const r = manifest.reciters.find((x) => x.key === job.reciter);
      const s = r?.surahs.find((x) => x.id === job.surah);
      // Audio is hosted upstream (quranicaudio) — absolute URL, size-only check.
      return s ? { url: s.url, bytes: s.bytes, sha256: null } : null;
    }
  }
}

function isJobComplete(job: DownloadJob, expectedBytes: number): boolean {
  try {
    const file = fileForJob(job);
    if (!file.exists) return false;
    const size = file.size;
    return typeof size === 'number' && size === expectedBytes;
  } catch {
    return false;
  }
}

export function isDownloaded(job: DownloadJob): boolean {
  try {
    return fileForJob(job).exists;
  } catch {
    return false;
  }
}

function invalidateForJob(job: DownloadJob) {
  switch (job.kind) {
    case 'chapter':
      invalidateChapter(job.id);
      break;
    case 'translation':
      invalidateTranslation(job.key);
      break;
    case 'segments':
      invalidateSegments(job.reciter);
      break;
    case 'audio':
      break;
  }
}

async function downloadJsonJob(
  job: DownloadJob,
  remote: { url: string; bytes: number; sha256: string | null },
): Promise<void> {
  ensureDir(tmpDir());
  const tmp = new File(tmpDir(), `${jobId(job).replace(/[:/]/g, '_')}.json`);
  try {
    if (tmp.exists) tmp.delete();
  } catch {
    // stale tmp; downloadFileAsync below is idempotent
  }
  const downloaded = await File.downloadFileAsync(remote.url, tmp, { idempotent: true });
  const text = await downloaded.text();
  if (remote.sha256) {
    const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);
    if (digest.toLowerCase() !== remote.sha256.toLowerCase()) {
      try {
        downloaded.delete();
      } catch {
        // already gone
      }
      throw new Error('integrity check failed');
    }
  }
  const dest = fileForJob(job);
  try {
    if (dest.exists) dest.delete();
  } catch {
    // replaced by move below
  }
  downloaded.move(dest);
}

async function downloadAudioJob(
  job: Extract<DownloadJob, { kind: 'audio' }>,
  remote: { url: string; bytes: number },
): Promise<void> {
  ensureDir(tmpDir());
  ensureDir(audioDir(job.reciter));
  const tmpUri = `${tmpDir().uri}/audio_${job.reciter}_${pad3(job.surah)}.mp3`;
  // The native progress callback fires per network chunk — hundreds per second
  // for a large surah like Al-Baqarah. Each setState rebuilds the store and
  // notifies every useSyncExternalStore subscriber synchronously, which for an
  // unthrottled stream pins the JS thread and freezes the UI until the download
  // ends. Coalesce to ~4 updates/sec (always emitting the final byte) so the
  // progress bar stays smooth without flooding React.
  let lastProgressAt = 0;
  const resumable = LegacyFileSystem.createDownloadResumable(
    remote.url,
    tmpUri,
    {},
    (progress) => {
      const totalBytes = progress.totalBytesExpectedToWrite || remote.bytes;
      const done = progress.totalBytesWritten >= totalBytes;
      const now = Date.now();
      if (!done && now - lastProgressAt < 250) return;
      lastProgressAt = now;
      setState({
        active: {
          job,
          receivedBytes: progress.totalBytesWritten,
          totalBytes,
        },
      });
    },
  );
  activeResumable = resumable;
  try {
    const result = await resumable.downloadAsync();
    if (!result) throw new Error('download cancelled');
    const tmp = new File(result.uri);
    const size = tmp.size;
    if (typeof size !== 'number' || size !== remote.bytes) {
      try {
        tmp.delete();
      } catch {
        // already gone
      }
      throw new Error('size check failed');
    }
    const dest = fileForJob(job);
    try {
      if (dest.exists) dest.delete();
    } catch {
      // replaced by move below
    }
    tmp.move(dest);
  } finally {
    activeResumable = null;
  }
}

async function runQueue() {
  if (running) return;
  running = true;
  sweepTmp();
  try {
    const manifest = await getManifest();
    while (state.pending.length > 0) {
      if (cancelRequested) {
        cancelRequested = false;
        setState({ pending: [], active: null });
        break;
      }
      const [job, ...rest] = state.pending;
      const id = jobId(job);
      const remote = manifest ? remoteFor(manifest, job) : null;
      if (!remote) {
        setState({ pending: rest, errors: { ...state.errors, [id]: 'not-in-manifest' } });
        continue;
      }
      if (isJobComplete(job, remote.bytes)) {
        setState({ pending: rest, completions: state.completions + 1 });
        continue;
      }
      const { [id]: _cleared, ...errors } = state.errors;
      setState({
        pending: rest,
        errors,
        active: { job, receivedBytes: 0, totalBytes: remote.bytes },
      });
      try {
        ensureDir(quranDir());
        ensureDir(textDir());
        ensureDir(translationsDir());
        ensureDir(segmentsDir());
        if (job.kind === 'audio') {
          await downloadAudioJob(job, remote);
        } else {
          await downloadJsonJob(job, remote);
        }
        invalidateForJob(job);
        setState({ active: null, completions: state.completions + 1 });
        if (manifest) {
          AsyncStorage.setItem(CONTENT_VERSION_KEY, manifest.contentVersion).catch(() => {});
        }
      } catch (err) {
        setState({
          active: null,
          errors: { ...state.errors, [id]: err instanceof Error ? err.message : 'failed' },
        });
      }
    }
  } finally {
    running = false;
    if (state.active) setState({ active: null });
  }
}

export function enqueue(jobs: DownloadJob | DownloadJob[]) {
  const list = Array.isArray(jobs) ? jobs : [jobs];
  const queuedIds = new Set([
    ...state.pending.map(jobId),
    ...(state.active ? [jobId(state.active.job)] : []),
  ]);
  const additions = list.filter((j) => !queuedIds.has(jobId(j)));
  if (additions.length === 0) return;
  setState({ pending: [...state.pending, ...additions] });
  void runQueue();
}

export function enqueueAllText(manifest: QuranManifest) {
  enqueue(manifest.chapters.map((c) => ({ kind: 'chapter', id: c.id }) as DownloadJob));
}

/**
 * Re-fetch only what the user already has, against the current manifest —
 * the "update downloads" action after a content-version bump. (Size-match
 * skipping makes unchanged files free.) Audio is upstream-hosted and stable,
 * so only text, translations and segments participate.
 */
export function enqueueUpdateOfDownloaded(manifest: QuranManifest) {
  const jobs: DownloadJob[] = [];
  for (const c of manifest.chapters) {
    if (c.id !== 1 && isDownloaded({ kind: 'chapter', id: c.id })) {
      jobs.push({ kind: 'chapter', id: c.id });
    }
  }
  for (const t of manifest.translations) {
    if (isDownloaded({ kind: 'translation', key: t.key })) {
      jobs.push({ kind: 'translation', key: t.key });
    }
  }
  for (const r of manifest.reciters) {
    if (isDownloaded({ kind: 'segments', reciter: r.key })) {
      jobs.push({ kind: 'segments', reciter: r.key });
    }
  }
  enqueue(jobs);
  AsyncStorage.setItem(CONTENT_VERSION_KEY, manifest.contentVersion).catch(() => {});
}

export type PreflightResult = { ok: true } | { ok: false; reason: 'insufficient-space' };

export function preflightAllAudio(manifest: QuranManifest, reciter: string): PreflightResult {
  const r = manifest.reciters.find((x) => x.key === reciter);
  if (!r) return { ok: true };
  const needed = r.surahs
    .filter((s) => !isJobComplete({ kind: 'audio', reciter, surah: s.id }, s.bytes))
    .reduce((sum, s) => sum + s.bytes, 0);
  try {
    const available = Paths.availableDiskSpace;
    if (typeof available === 'number' && needed + DISK_HEADROOM_BYTES > available) {
      return { ok: false, reason: 'insufficient-space' };
    }
  } catch {
    // If the platform can't report space, attempt anyway.
  }
  return { ok: true };
}

export function enqueueAllAudio(manifest: QuranManifest, reciter: string) {
  const r = manifest.reciters.find((x) => x.key === reciter);
  if (!r) return;
  enqueue([
    { kind: 'segments', reciter },
    ...r.surahs.map((s) => ({ kind: 'audio', reciter, surah: s.id }) as DownloadJob),
  ]);
}

export function cancelPending(predicate?: (job: DownloadJob) => boolean) {
  if (!predicate) {
    cancelRequested = true;
    if (activeResumable) {
      activeResumable.cancelAsync().catch(() => {});
    }
    setState({ pending: [] });
    return;
  }
  setState({ pending: state.pending.filter((j) => !predicate(j)) });
}

export function removeChapter(chapter: number) {
  if (chapter === 1) return; // bundled
  try {
    const file = chapterFile(chapter);
    if (file.exists) file.delete();
  } catch {
    // best effort
  }
  invalidateChapter(chapter);
  setState({ completions: state.completions + 1 });
}

export function removeTranslation(key: string) {
  try {
    const file = translationFile(key);
    if (file.exists) file.delete();
  } catch {
    // best effort
  }
  invalidateTranslation(key);
  setState({ completions: state.completions + 1 });
}

export function removeAudio(reciter: string, surah?: number) {
  try {
    if (surah != null) {
      const file = audioFile(reciter, surah);
      if (file.exists) file.delete();
    } else {
      const dir = audioDir(reciter);
      if (dir.exists) dir.delete();
      const seg = segmentsFile(reciter);
      if (seg.exists) seg.delete();
      invalidateSegments(reciter);
    }
  } catch {
    // best effort
  }
  setState({ completions: state.completions + 1 });
}

export function removeAllContent() {
  cancelPending();
  // Remove content subdirectories but keep the cached manifest so the
  // downloads screen still works offline after a wipe.
  const audioRoot = new Directory(quranDir(), 'audio');
  for (const dir of [textDir(), translationsDir(), segmentsDir(), audioRoot, tmpDir()]) {
    try {
      if (dir.exists) dir.delete();
    } catch {
      // best effort
    }
  }
  invalidateAll();
  AsyncStorage.removeItem(CONTENT_VERSION_KEY).catch(() => {});
  setState({ completions: state.completions + 1 });
}

export type StorageUsage = { textBytes: number; translationBytes: number; audioBytes: number };

function dirBytes(dir: Directory): number {
  try {
    if (!dir.exists) return 0;
    let total = 0;
    for (const entry of dir.list()) {
      if (entry instanceof File) total += entry.size ?? 0;
      else total += dirBytes(entry);
    }
    return total;
  } catch {
    return 0;
  }
}

export function storageUsage(): StorageUsage {
  let audioBytes = 0;
  try {
    const root = new Directory(quranDir(), 'audio');
    audioBytes = dirBytes(root);
  } catch {
    // 0
  }
  return {
    textBytes: dirBytes(textDir()),
    translationBytes: dirBytes(translationsDir()) + dirBytes(segmentsDir()),
    audioBytes,
  };
}

export async function downloadedContentVersion(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(CONTENT_VERSION_KEY);
  } catch {
    return null;
  }
}
