// Romanian text of the trainer profile screens (Task 499, F-076). All PROPOSED, for the copy review. Kept out of the
// merged `ro` table and loaded with the discovery route chunk, so it leaves a build without F-076 (T-201).
import { fill, type Params } from './index.ts';

export const roDiscovery = {
  'discovery.profile.editorTitle': 'Profil public de antrenor',
  'discovery.profile.title': 'Profil de antrenor',
  'discovery.profile.audience':
    'După publicare, orice persoană conectată la Reps poate vedea tot ce scrii aici. Jurnalele clienților tăi rămân private.',
  'discovery.profile.name': 'Nume afișat (opțional)',
  'discovery.profile.nameHint': 'Numele din contul tău nu este preluat. Apare doar ce scrii aici.',
  'discovery.profile.description': 'Descriere',
  'discovery.profile.descriptionHint': 'Obligatorie pentru publicare.',
  'discovery.profile.services': 'Servicii',
  'discovery.profile.conditions': 'Condiții',
  'discovery.profile.availability': 'Disponibilitate',
  'discovery.profile.statusPublished': 'Publicat',
  'discovery.profile.statusDraft': 'Nepublicat',
  'discovery.profile.publish': 'Publică profilul',
  'discovery.profile.saveDraft': 'Salvează fără publicare',
  'discovery.profile.saveChanges': 'Salvează modificările',
  'discovery.profile.unpublish': 'Retrage profilul',
  'discovery.profile.unpublishConfirm': 'Retragi profilul?',
  'discovery.profile.unpublishBody':
    'Nimeni nu îl va mai putea vedea. Textul salvat rămâne aici și îl poți publica din nou.',
  'discovery.profile.publishedDone': 'Profilul a fost publicat.',
  'discovery.profile.saved': 'Profilul a fost salvat.',
  'discovery.profile.unpublished': 'Profilul a fost retras.',
  'discovery.profile.descriptionRequired': 'Scrie o descriere ca să poți publica profilul.',
  'discovery.profile.tooLong': 'Textul este prea lung: cel mult {max} de caractere.',
  'discovery.profile.failed': 'Profilul nu a fost salvat. Încearcă din nou.',
  'discovery.profile.changedElsewhere':
    'Profilul a fost schimbat pe alt dispozitiv. Acum vezi varianta nouă: verific-o și încearcă din nou.',
  'discovery.profile.changedKept':
    'Profilul a fost schimbat între timp. Textul tău este păstrat: verifică starea de sus și alege din nou.',
  'discovery.profile.empty': '(gol)',
  'discovery.profile.savedNow': 'Varianta salvată acum',
  'discovery.profile.linkHeading': 'Linkul profilului',
  'discovery.profile.link': 'Link',
  'discovery.profile.linkHint': 'Persoana care deschide linkul trebuie să fie conectată la Reps.',
  'discovery.profile.copyLink': 'Copiază linkul',
  'discovery.profile.copied': 'Link copiat',
  'discovery.profile.copyFailed': 'Linkul nu s-a putut copia. Selectează-l și copiază-l manual.',
  'discovery.profile.share': 'Trimite linkul',
  'discovery.profile.view': 'Vezi profilul publicat',
  'discovery.profile.notFound': 'Profilul nu există sau nu mai este publicat.',
  'discovery.profile.unverified': 'Informațiile sunt scrise de antrenor. Reps nu le-a verificat.',
} as const;

export type DiscoveryKey = keyof typeof roDiscovery;

export function tDiscovery<K extends DiscoveryKey>(key: K, ...args: Params<typeof roDiscovery, K>): string {
  return fill(roDiscovery[key], args[0]);
}
