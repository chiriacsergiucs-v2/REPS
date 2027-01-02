// Romanian text of starter routine links (F-066, Task 1042): the review of a received routine and the trainer's link.
// PROPOSED, for the copy review. Kept out of the merged `ro` table.
import { fill, type Params } from './index.ts';

export const roStarterRoutine = {
  'starter.title': 'Rutină primită',
  'starter.copy':
    'Copia pe care o salvezi este o rutină a ta, nu un antrenament atribuit. Niciun antrenor nu îți vede jurnalul prin ea.',
  'starter.own': 'Acesta este linkul tău.',
  'starter.already': 'Ai deja o copie. Poți salva încă una.',
  'starter.save': 'Salvează o copie',
  'starter.saved': 'Am salvat o copie în rutinele tale.',
  'starter.routines': 'Vezi rutinele mele',
  'starter.gone': 'Linkul nu mai funcționează. Cere-i antrenorului un link nou.',
  'starter.stale':
    'Antrenorul a modificat rutina între timp. Nu am salvat nimic. Verifică varianta nouă, apoi salveaz-o.',
  'starter.unconfirmed': 'Nu am primit confirmarea. Apasă din nou „Salvează o copie”.',
  'starter.field': 'Linkul primit',
  'starter.fieldHint': 'Lipește linkul cu rutina.',
  'starter.fieldInvalid': 'Acesta nu pare un link cu o rutină.',
  'starter.open': 'Deschide rutina',
  'starter.link.shows':
    'Linkul unui plan arată numele, exercițiile, seriile și repetările din ultima versiune, fără notă și fără greutăți.',
  'starter.link.create': 'Creează link',
  'starter.link.createNamed': 'Creează link pentru planul „{plan}”',
  'starter.link.label': 'Link pentru planul „{plan}”',
  'starter.link.copy': 'Copiază linkul',
  'starter.link.copyNamed': 'Copiază linkul planului „{plan}”',
  'starter.link.copied': 'Link copiat.',
  'starter.link.copyFailed': 'Linkul nu s-a putut copia. Selectează-l și copiază-l manual.',
  'starter.link.send': 'Trimite linkul',
  'starter.link.sendNamed': 'Trimite linkul planului „{plan}”',
  'starter.link.remove': 'Șterge linkul',
  'starter.link.removeNamed': 'Șterge linkul planului „{plan}”',
  'starter.link.removeTitle': 'Ștergi linkul?',
  'starter.link.removeBody': 'Linkul nu va mai funcționa. Copiile deja salvate rămân.',
  'starter.link.ready': 'Linkul este gata.',
  'starter.link.removed': 'Linkul a fost șters.',
  'starter.link.alreadyRemoved': 'Linkul era deja șters.',
} as const satisfies Record<string, string>;

export type StarterRoutineKey = keyof typeof roStarterRoutine;

/** The text of a starter routine key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tStarterRoutine<K extends StarterRoutineKey>(
  key: K,
  ...args: Params<typeof roStarterRoutine, K>
): string {
  return fill(roStarterRoutine[key], args[0]);
}
