// The labelled previous set of the set row (Task 201, F-057), once for the web and the Expo app (ADR-041): the read and
// the choice of wording. Its own entry, so a build without F-057 carries neither (T-201). A workout that follows a routine
// passes it.
import {
  previousSetLabel,
  readPreviousSet,
  readPreviousSets,
  type PreviousSet,
  type PreviousSetValues,
} from '@reps/domain-strength';
import { shortDate } from '@reps/i18n';
import { tPreviousSet } from '@reps/i18n/w4strength';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { setSummary } from './strength.ts';

export type PreviousSetRoutine = { id: Uuid; name: string };
/** The answer and the exercise it belongs to. */
export type FoundPreviousSet = { exerciseId: Uuid; previous: PreviousSet };

/** Reads the exercise's previous set; null when there is none or the read failed. The returned function drops the answer. */
export function loadPreviousSet(
  exerciseId: Uuid,
  routineId: Uuid | null,
  onFound: (found: FoundPreviousSet | null) => void,
): () => void {
  let live = true;
  void readPreviousSet(exerciseId, routineId).then((r) => {
    if (live) onFound(r.ok && r.value ? { exerciseId, previous: r.value } : null);
  });
  return () => {
    live = false;
  };
}

/** The sets of the "previous" column; an empty list when there are none or the read failed. */
export function loadPreviousSets(
  exerciseId: Uuid,
  routineId: Uuid | null,
  onFound: (sets: PreviousSetValues[]) => void,
): () => void {
  let live = true;
  void readPreviousSets(exerciseId, routineId).then((r) => {
    if (live) onFound(r.ok ? r.value : []);
  });
  return () => {
    live = false;
  };
}

/** The label's text; null (show nothing) with no set, or while the answer held is another exercise's. */
export function previousSetText(
  found: FoundPreviousSet | null,
  { exerciseId, routine, today }: { exerciseId: Uuid; routine?: PreviousSetRoutine | undefined; today: CivilDate },
): string | null {
  const previous = found?.exerciseId === exerciseId ? found.previous : null;
  const label = previousSetLabel(previous, routine?.name ?? null);
  if (!previous || !label) return null;
  const params = { date: shortDate(previous.sessionDate, today), set: setSummary(previous) };
  switch (label) {
    case 'routine':
      return tPreviousSet('strength.previousSet.routine', { ...params, routine: routine?.name ?? '' });
    case 'other_routine':
      return tPreviousSet('strength.previousSet.otherRoutine', params);
    default:
      return tPreviousSet('strength.previousSet.unnamed', params);
  }
}
