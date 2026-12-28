// The labelled previous set of the set row (Task 201, SCR-021). Passed to the screen only by a build that enables F-057,
// so a build without it carries neither the read nor the text (T-201). The read and the wording: `@reps/app-core`.
import { useEffect, useState, type ReactElement } from 'react';
import {
  loadPreviousSet,
  previousSetText,
  type FoundPreviousSet,
  type PreviousSetRoutine,
} from '@reps/app-core/previous-set';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import './strength.css';

function PreviousSetLabel({
  exerciseId,
  routine,
  today,
}: {
  exerciseId: Uuid;
  routine?: PreviousSetRoutine | undefined;
  today: CivilDate;
}): ReactElement | null {
  const [found, setFound] = useState<FoundPreviousSet | null>(null);
  const routineId = routine?.id ?? null;
  useEffect(() => loadPreviousSet(exerciseId, routineId, setFound), [exerciseId, routineId]);
  const text = previousSetText(found, { exerciseId, routine, today });
  return text === null ? null : <p className="strength__cue">{text}</p>;
}

export const previousSetParts = { Label: PreviousSetLabel };
export type PreviousSetParts = typeof previousSetParts;
