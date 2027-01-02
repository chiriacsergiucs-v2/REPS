// Romanian text of the question after a workout that followed a routine (F-058, Task 340). PROPOSED, for the copy
// review. Loaded with the strength route chunk.
import { fill, type Params } from './index.ts';

export const roRoutineKeep = {
  'keep.title': 'Schimbări față de rutină',
  'keep.saved': 'Antrenamentul este salvat. Ai lucrat altfel decât în rutina „{name}”.',
  'keep.choose': 'Bifează ce vrei să păstrezi în rutină. Restul rămâne cum e.',
  'keep.sets': '{exercise} – serii: {to} (în rutină: {from})',
  'keep.remove': 'Elimină din rutină: {exercise}',
  'keep.order': 'Ordinea nouă: {exercises}',
  'keep.add': 'Adaugă în rutină: {exercise}. Serii: {sets} · Repetări: {reps}',
  'keep.save': 'Păstrează',
  'keep.notNow': 'Nu păstra',
  'keep.nothingChosen': 'Bifează cel puțin o schimbare.',
  'keep.noLines': 'Rutina ar rămâne fără exerciții. Lasă cel puțin unul.',
  'keep.notAuthor': 'Doar autorul rutinei o poate schimba. Diferențele din antrenament:',
  'keep.stale': 'Între timp, rutina a fost modificată sau ștearsă. Nu am păstrat nimic.',
  'keep.denied': 'Doar autorul rutinei o poate schimba. Nu am păstrat nimic.',
  'keep.unconfirmed': 'Nu am primit confirmarea. Apasă din nou „Păstrează”.',
  'keep.done': 'Rutina a fost actualizată.',
} as const satisfies Record<string, string>;

export type RoutineKeepKey = keyof typeof roRoutineKeep;

/** The text of a routine-keep key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tRoutineKeep<K extends RoutineKeepKey>(key: K, ...args: Params<typeof roRoutineKeep, K>): string {
  return fill(roRoutineKeep[key], args[0]);
}
