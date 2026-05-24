/**
 * Mapping from Adhkar entry IDs → Hisn al-Muslim audio IDs.
 *
 * Reciter: Sheikh Sa'eed Al-Qahtani (author of the book).
 * Source: hisnmuslim.com — audio CDN `https://www.hisnmuslim.com/audio/ar/{id}.mp3`.
 * Permitted for da'wah/non-commercial distribution with attribution.
 *
 * Morning and evening adhkar share the same audio file in the source book
 * (chapter 27: "Adhkar al-Sabah wa al-Masa"), because the dua text is identical
 * apart from substituting "أصبحنا" (morning) ↔ "أمسينا" (evening).
 *
 * Entries not present in the source book are intentionally omitted; the play
 * button will be disabled for those.
 */
export const HISNMUSLIM_BASE = 'https://www.hisnmuslim.com/audio/ar';

export const ADHKAR_AUDIO_ID_MAP: Readonly<Record<string, number>> = {
  // Morning
  'm-1': 75, // Ayat al-Kursi
  'm-2': 76, // Ikhlas + Falaq + Nas (×3)
  'm-3': 77, // Asbahna wa asbaha al-mulku lillah
  'm-4': 78, // Allahumma bika asbahna
  'm-5': 79, // Sayyid al-Istighfar
  'm-6': 82, // Allahumma 'afini fi badani
  'm-7': 83, // Hasbiyallahu (×7)
  'm-8': 84, // Allahumma inni as'aluka al-'afw wal-'afiyah
  'm-9': 85, // Allahumma 'alim al-ghayb wa al-shahadah
  'm-10': 86, // Bismillah alladhi la yadurr (×3)
  'm-11': 87, // Radhitu billahi rabban (×3)
  'm-12': 88, // Ya Hayyu Ya Qayyum
  'm-13': 90, // Asbahna 'ala fitrat al-Islam
  'm-14': 91, // Subhan Allah wa bi-hamdihi (×100)
  'm-15': 93, // La ilaha illa Allah wahdah (×100)
  'm-16': 94, // Subhan Allah wa bi-hamdihi 'adada khalqihi (×3)
  'm-17': 98, // Allahumma salli wa sallim (×10)
  'm-18': 96, // Astaghfirullah wa atubu ilayh (×100)

  // Evening — same audio (book combines them; substitute "أمسينا" verbally)
  'e-1': 75,
  'e-2': 76,
  'e-3': 77,
  'e-4': 78,
  'e-5': 79,
  'e-6': 82,
  'e-7': 83,
  'e-8': 84,
  'e-9': 86,
  'e-10': 87,
  'e-11': 97, // A'udhu bi-kalimat Allah al-tammat (×3) — evening-only
  'e-12': 98,
  'e-13': 96,
};

export function audioUrlForEntry(entryId: string): string | undefined {
  const id = ADHKAR_AUDIO_ID_MAP[entryId];
  if (id == null) return undefined;
  return `${HISNMUSLIM_BASE}/${id}.mp3`;
}
