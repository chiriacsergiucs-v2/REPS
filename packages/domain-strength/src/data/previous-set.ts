// Task 201: the owner's previous set of an exercise (`strength_previous_set`, Task 200): an invoker read under row-level
// security (ADR-009). Kept apart from `StrengthServer` so a build without F-057 carries no call to it (T-201).
import { canonicalDecimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { ok, type Result } from '@reps/shared/result';
import type { PreviousSet } from '../model/previous-set.ts';
import { read, type ReadError } from './server.ts';

/** A null routine asks for none: the latest set, never marked. */
export async function readPreviousSet(
  exerciseId: Uuid,
  routineId: Uuid | null,
): Promise<Result<PreviousSet | null, ReadError>> {
  const found = await read<(Omit<PreviousSet, 'loadValue'> & { loadValue: string }) | null>('strength_previous_set', {
    p_exercise_id: exerciseId,
    p_routine_id: routineId,
  });
  if (!found.ok) return found;
  return ok(found.value ? { ...found.value, loadValue: canonicalDecimal(found.value.loadValue) } : null);
}

export type PreviousSetValues = Pick<PreviousSet, 'loadValue' | 'loadUnit' | 'reps'>;

/** Every set, in order, of the exercise's latest session of the routine, or of any session (the set table's column). */
export async function readPreviousSets(
  exerciseId: Uuid,
  routineId: Uuid | null,
): Promise<Result<PreviousSetValues[], ReadError>> {
  const found = await read<(Omit<PreviousSetValues, 'loadValue'> & { loadValue: string })[]>('strength_previous_sets', {
    p_exercise_id: exerciseId,
    p_routine_id: routineId,
  });
  return found.ok ? ok(found.value.map((s) => ({ ...s, loadValue: canonicalDecimal(s.loadValue) }))) : found;
}
