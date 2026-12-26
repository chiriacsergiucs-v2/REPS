// C-ST-26 normalizeExerciseName: the device twin of the server name key `lower(NFC(trim(name)))` (D-416, D-309); the
// SQL test strength_exercises.sql holds the parity vector. A name is valid when it is not empty after trimming
// (F-007 E1).
import { nameKey } from '@reps/shared/name-key';
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid } from '@reps/shared/errors';
import type { Exercise } from './types.ts';

/** The stored form of a typed name: trimmed and NFC (data-model.md, strength_exercises.name). */
export function cleanExerciseName(name: string): string {
  return name.normalize('NFC').trim();
}

/** The exercise names of a session's sets, each once in the order first met: "Genuflexiuni, Împins". */
export function sessionExerciseNames(sets: readonly { exerciseName: string }[]): string {
  return [...new Set(sets.map((s) => s.exerciseName))].join(', ');
}

export function normalizeExerciseName(name: string): string {
  return nameKey(name);
}

export function validateExerciseName(name: string): Result<string, Invalid<'name'>> {
  const clean = cleanExerciseName(name);
  return clean === '' ? err({ kind: 'invalid', field: 'name', code: 'required' }) : ok(clean);
}

/** The exercise whose key equals the typed name (AC-F007-02), else null. */
export function findSameName(name: string, exercises: ReadonlyArray<Exercise>): Exercise | null {
  const key = normalizeExerciseName(name);
  if (key === '') return null;
  return exercises.find((e) => normalizeExerciseName(e.name) === key) ?? null;
}

/** SCR-024 filter: contains, case-insensitive, NFC; an empty query lists every exercise. */
export function searchExerciseList(text: string, exercises: ReadonlyArray<Exercise>): Exercise[] {
  const key = normalizeExerciseName(text);
  return exercises
    .filter((e) => key === '' || normalizeExerciseName(e.name).includes(key))
    .sort((a, b) => a.name.localeCompare(b.name, 'ro'));
}
