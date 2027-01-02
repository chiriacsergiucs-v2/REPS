// Romanian text of the screens of Tasks 1025 (F-026 share link and visitor landing) and 1040 (F-064 sharing overview).
// All PROPOSED, for the copy review. Kept out of the merged `ro` table and loaded with the route chunks, so it leaves a
// build without these features (T-201).
import { fill, type Params } from './index.ts';

export const roScreensS5 = {
  'share.link.heading': 'Link de distribuire',
  'share.link.hint':
    'Linkul nu conține nicio valoare din jurnal. Cine îl deschide vede doar o pagină de prezentare Reps. Imaginea o trimiți separat.',
  'share.link.create': 'Creează link',
  'share.link.label': 'Link',
  'share.link.copy': 'Copiază linkul',
  'share.link.copied': 'Link copiat',
  'share.link.copyFailed': 'Linkul nu s-a putut copia. Selectează-l și copiază-l manual.',
  'share.link.send': 'Trimite linkul',
  'share.link.failed': 'Linkul nu a fost creat. Încearcă din nou.',
  'share.landing.title': 'Ai primit un link Reps',
  'share.landing.text':
    'Reps este un jurnal de mâncare și antrenamente. Deschiderea acestei pagini nu trimite și nu înregistrează nimic.',
  'share.landing.signIn': 'Intră în cont ca să continui',
  'share.landing.continue': 'Continuă spre jurnalul meu',
  'share.landing.notFound': 'Linkul nu mai este valabil.',
  'share.landing.failed': 'Nu am putut continua. Încearcă din nou.',
  'overview.title': 'Ce partajezi',
  'overview.open': 'Vezi tot ce partajezi',
  'overview.intro': 'Ce vede fiecare antrenor acum.',
  'overview.empty': 'Nu ai niciun antrenor conectat.',
  'overview.changedAt': 'Ultima modificare: {datetime}',
  'overview.wholeHistory': 'Tot istoricul, până când retragi accesul.',
  'overview.entriesFrom': 'Intrări din {datetime}',
  'overview.entriesUntil': 'Intrări până la {datetime}',
  'overview.accessFrom': 'Acces din {datetime}',
  'overview.accessUntil': 'Acces până la {datetime}',
  'overview.change': 'Modifică sau retrage accesul pentru {trainer}',
  'overview.connected': 'Conectat',
  'overview.unnamed': 'Antrenor fără nume afișat',
  'overview.access': '{trainer} are acces la jurnalul tău',
  'overview.manage': 'Gestionează',
} as const;

export type ScreensS5Key = keyof typeof roScreensS5;

export function tS5<K extends ScreensS5Key>(key: K, ...args: Params<typeof roScreensS5, K>): string {
  return fill(roScreensS5[key], args[0]);
}
