// C-ST-05 validateSet (F-008 validation, D-352, AC-F008-02): load a number >= 0 (0 for body weight) typed with a comma
// or a point, reps a whole number >= 1, unit kg or lb. Nothing is clamped or rounded (ADR-012); each problem is a typed
// value with its field. The server repeats the same checks (strength_finish_session, T-035).
import { parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import type { Invalid } from '@reps/shared/errors';
import { err, ok, type Result } from '@reps/shared/result';
import type { LoadUnit } from './types.ts';

export type SetFormValues = { load: string; unit: LoadUnit | null; reps: string };
export type ValidSet = { loadValue: Decimal; loadUnit: LoadUnit; reps: number };
/** Codes: `not_a_number`, `negative`, `required`, `not_integer`, `below_one`. */
export type SetProblem = Invalid<'loadValue' | 'loadUnit' | 'reps'>;

export function validateSet(values: SetFormValues): Result<ValidSet, SetProblem[]> {
  const problems: SetProblem[] = [];
  const load = parseDecimalRo(values.load);
  let loadValue: Decimal | null = null;
  if (!load.ok) problems.push({ kind: 'invalid', field: 'loadValue', code: 'not_a_number' });
  else if (load.value.startsWith('-')) problems.push({ kind: 'invalid', field: 'loadValue', code: 'negative' });
  else loadValue = load.value;
  if (values.unit !== 'kg' && values.unit !== 'lb') {
    problems.push({ kind: 'invalid', field: 'loadUnit', code: 'required' });
  }
  const repsText = values.reps.trim();
  const repsNumber = parseDecimalRo(repsText);
  let reps: number | null = null;
  if (!repsNumber.ok) problems.push({ kind: 'invalid', field: 'reps', code: 'not_a_number' });
  else if (repsNumber.value.includes('.')) problems.push({ kind: 'invalid', field: 'reps', code: 'not_integer' });
  else if (repsNumber.value.startsWith('-') || Number(repsNumber.value) < 1) {
    problems.push({ kind: 'invalid', field: 'reps', code: 'below_one' });
  } else if (!Number.isSafeInteger(Number(repsNumber.value))) {
    problems.push({ kind: 'invalid', field: 'reps', code: 'not_a_number' });
  } else reps = Number(repsNumber.value);
  if (problems.length > 0 || loadValue === null || reps === null || values.unit === null) return err(problems);
  return ok({ loadValue, loadUnit: values.unit, reps });
}

/** Codes: `not_a_number`, `not_integer`, `out_of_range`. */
export type EffortProblem = Invalid<'effort'>;

/**
 * Task 242 (C-ST-43): perceived effort, RPE, a whole number from 1 to 10 (Question 114). Empty text is no rating (`null`,
 * never 0). A value outside 1 to 10 or not whole is a typed problem, never clamped or rounded (QG-15). The server repeats
 * the same checks (strength_finish_session, migration 20261226030100, T-035).
 */
export function validateEffort(text: string): Result<number | null, EffortProblem> {
  const trimmed = text.trim();
  if (trimmed === '') return ok(null);
  const parsed = parseDecimalRo(trimmed);
  if (!parsed.ok) return err({ kind: 'invalid', field: 'effort', code: 'not_a_number' });
  if (parsed.value.includes('.')) return err({ kind: 'invalid', field: 'effort', code: 'not_integer' });
  const n = Number(parsed.value);
  if (!Number.isSafeInteger(n) || n < 1 || n > 10)
    return err({ kind: 'invalid', field: 'effort', code: 'out_of_range' });
  return ok(n);
}
