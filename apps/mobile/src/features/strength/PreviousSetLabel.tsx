// The labelled previous set of the native set row (Task 201; web: ui/previous-set.tsx). Shown only with F-057. The read
// and the wording: `@reps/app-core`.
import {
  loadPreviousSet,
  loadPreviousSets,
  previousSetText,
  type FoundPreviousSet,
  type PreviousSetRoutine,
} from '@reps/app-core/previous-set';
import type { PreviousSetValues } from '@reps/domain-strength';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText } from '@reps/ui-native';
import { useEffect, useState } from 'react';

export function PreviousSetLabel({
  exerciseId,
  routine,
  today,
}: {
  exerciseId: Uuid;
  routine?: PreviousSetRoutine | undefined;
  today: CivilDate;
}) {
  const [found, setFound] = useState<FoundPreviousSet | null>(null);
  const routineId = routine?.id ?? null;
  useEffect(() => loadPreviousSet(exerciseId, routineId, setFound), [exerciseId, routineId]);
  const text = previousSetText(found, { exerciseId, routine, today });
  return text === null ? null : <AppText color="muted">{text}</AppText>;
}

/** Reads every previous set of the exercise and hands it to the screen, which writes it into the set rows. */
export function PreviousSetsRead({
  exerciseId,
  routineId,
  onFound,
}: {
  exerciseId: Uuid;
  routineId: Uuid | null;
  onFound: (exerciseId: Uuid, sets: PreviousSetValues[]) => void;
}) {
  useEffect(
    () => loadPreviousSets(exerciseId, routineId, (sets) => onFound(exerciseId, sets)),
    [exerciseId, routineId, onFound],
  );
  return null;
}
