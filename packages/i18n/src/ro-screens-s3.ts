// Romanian text of the trainer search and inquiry screens (Tasks 501 and 504; SCR-145, SCR-151). All PROPOSED, for the
// copy review. Kept out of the merged `ro` table and loaded with the discovery route chunk (T-201).
import { fill, type Params } from './index.ts';

export const roScreensS3 = {
  'discovery.search.title': 'Caută antrenori',
  'discovery.search.format': 'Format',
  'discovery.search.area': 'Zonă',
  'discovery.search.hint': 'Scrie exact cum l-a scris antrenorul, de exemplu „online”. Lasă gol ca să nu filtrezi.',
  'discovery.search.submit': 'Caută',
  'discovery.search.results': 'Rezultate',
  'discovery.search.count': 'Profiluri afișate: {count}',
  'discovery.search.limited': 'Sunt afișate doar primele {count} profiluri. Completează un filtru.',
  'discovery.search.empty': 'Niciun antrenor găsit.',
  'discovery.search.unnamed': 'Antrenor fără nume afișat',
  'discovery.terms.title': 'Cum te găsesc în căutare',
  'discovery.terms.hint': 'Text liber, vizibil pentru oricine caută, cât timp profilul este publicat.',
  'discovery.terms.formatHint': 'De exemplu: online sau la sală.',
  'discovery.terms.areaHint': 'O zonă generală, nu o adresă.',
  'discovery.terms.save': 'Salvează formatul și zona',
  'discovery.terms.saved': 'Formatul și zona au fost salvate.',
  'discovery.terms.failed': 'Formatul și zona nu au fost salvate. Încearcă din nou.',
  'discovery.terms.stale': 'Profilul a fost schimbat între timp. Verifică și salvează din nou.',
  'discovery.terms.tooLong': 'Textul este prea lung: cel mult {max} de caractere.',
} as const;

export type ScreensS3Key = keyof typeof roScreensS3;

export function tS3<K extends ScreensS3Key>(key: K, ...args: Params<typeof roScreensS3, K>): string {
  return fill(roScreensS3[key], args[0]);
}
