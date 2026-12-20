// The recall sheet's state (Task 222, PF-052, F-121; owner decision G9 2026-12-20): the civil date before which the
// sheet is not shown again, kept on the server for the account (C-ID-15, C-ID-16). Pure; the kernel only.
import type { CivilDate } from '@reps/shared/time';

export type RecallState = { recallDismissedUntil: CivilDate; revision: number };

/**
 * True when the sheet may show on `today` (the account's civil date): it was never dismissed, or `today` has reached
 * the date it was dismissed until. Civil dates compare as text (`YYYY-MM-DD`).
 */
export function recallDue(state: RecallState | null, today: CivilDate): boolean {
  return state === null || today >= state.recallDismissedUntil;
}
