import { Directory, File, Paths } from 'expo-file-system';

/**
 * On-disk layout for downloaded Quran content. Lives in the DOCUMENT
 * directory (not cache): these are explicit user downloads and must survive
 * OS disk-pressure cleanups. `tmp/` holds in-flight downloads which are
 * atomically moved into place after integrity checks (and swept on launch).
 */

const ROOT_SUBDIR = 'quran';

export const quranDir = () => new Directory(Paths.document, ROOT_SUBDIR);
export const textDir = () => new Directory(quranDir(), 'text');
export const translationsDir = () => new Directory(quranDir(), 'translations');
export const segmentsDir = () => new Directory(quranDir(), 'segments');
export const audioDir = (reciter: string) => new Directory(quranDir(), 'audio', reciter);
export const tmpDir = () => new Directory(quranDir(), 'tmp');

export const pad3 = (n: number) => String(n).padStart(3, '0');

export const manifestFile = () => new File(quranDir(), 'manifest.json');
export const chapterFile = (chapter: number) => new File(textDir(), `${pad3(chapter)}.json`);
export const translationFile = (key: string) => new File(translationsDir(), `${key}.json`);
export const segmentsFile = (reciter: string) => new File(segmentsDir(), `${reciter}.json`);
export const audioFile = (reciter: string, surah: number) =>
  new File(audioDir(reciter), `${pad3(surah)}.mp3`);

export function ensureDir(dir: Directory) {
  try {
    if (!dir.exists) dir.create({ intermediates: true });
  } catch {
    // May already exist (concurrent creation); subsequent writes will surface real failures.
  }
}
