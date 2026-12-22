// Task 201: the label of the previous set (the read of Task 200, `strength_previous_set`). Pure rules (EN-4).
import type { ResumeSource } from './types.ts';

/** The answer of `strength_previous_set`: the set, its date and whether it comes from another routine. */
export type PreviousSet = ResumeSource & { fromOtherRoutine: boolean };

/**
 * Which label a previous set gets; null shows nothing (a missing reference is never a zero). `other_routine` is the
 * marked fallback; `routine` names the routine asked for; `unnamed` is used while no routine was asked for.
 */
export function previousSetLabel(
  previous: PreviousSet | null,
  routineName: string | null,
): 'routine' | 'other_routine' | 'unnamed' | null {
  if (!previous) return null;
  if (previous.fromOtherRoutine) return 'other_routine';
  return routineName === null ? 'unnamed' : 'routine';
}
