// Romanian text of the personal routines screen (F-010, Task 767). PROPOSED, for the copy review. Kept out of the merged
// `ro` table and loaded with the strength route chunk.
import { fill, type Params } from './index.ts';

export const roRoutines = {
  'routines.title': 'Rutinele mele',
  'routines.empty': 'Încă nu ai rutine.',
  'routines.loadFailed': 'Rutinele nu au putut fi încărcate.',
  'routines.day.1': 'Luni',
  'routines.day.2': 'Marți',
  'routines.day.3': 'Miercuri',
  'routines.day.4': 'Joi',
  'routines.day.5': 'Vineri',
  'routines.day.6': 'Sâmbătă',
  'routines.day.7': 'Duminică',
  'routines.noDay': 'Fără zi fixă',
  'routines.line': 'Serii: {sets} · Repetări: {reps}',
  'routines.holdLine': 'Serii: {sets} · Secunde: {reps}',
  'routines.rest': 'Pauză: {seconds} s',
  'routines.start': 'Începe antrenamentul',
  'routines.startNamed': 'Începe antrenamentul „{name}”',
  'routines.new': 'Rutină nouă',
  'routines.edit': 'Editează',
  'routines.editNamed': 'Editează rutina „{name}”',
  'routines.openLink': 'Deschide un link cu o rutină',
  'routines.delete': 'Șterge rutina',
  'routines.deleteNamed': 'Șterge rutina „{name}”',
  'routines.deleteTitle': 'Ștergi rutina?',
  'routines.deleted': 'Rutina a fost ștearsă.',
  'routines.stale': 'Între timp, rutina a fost modificată. Am încărcat varianta actuală; nu am șters nimic.',
} as const satisfies Record<string, string>;

export type RoutinesKey = keyof typeof roRoutines;

/** The text of a routines key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tRoutines<K extends RoutinesKey>(key: K, ...args: Params<typeof roRoutines, K>): string {
  return fill(roRoutines[key], args[0]);
}
