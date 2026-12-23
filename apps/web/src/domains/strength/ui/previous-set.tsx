// The labelled previous set of the set row (Task 201, SCR-021). Passed to the screen only by a build that enables F-057,
// so a build without it carries neither the read nor the text (T-201). No routine entity exists yet, so no caller passes
// a routine (Question 128).
import { useEffect, useState, type ReactElement } from 'react';
import { tPreviousSet } from '@reps/i18n/w4strength';
import { readPreviousSet } from '@reps/domain-strength/data';
import { previousSetLabel, type PreviousSet } from '@reps/domain-strength/model';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { setSummary, shortDate } from './shared.tsx';
import './strength.css';

function PreviousSetLabel({
  exerciseId,
  routine,
  today,
}: {
  exerciseId: Uuid;
  routine?: { id: Uuid; name: string } | undefined;
  today: CivilDate;
}): ReactElement | null {
  const [found, setFound] = useState<{ exerciseId: Uuid; previous: PreviousSet } | null>(null);
  useEffect(() => {
    let live = true;
    void readPreviousSet(exerciseId, routine?.id ?? null).then(
      (r) => live && setFound(r.ok && r.value ? { exerciseId, previous: r.value } : null),
    );
    return () => {
      live = false;
    };
  }, [exerciseId, routine?.id]);

  // An answer for another exercise is never shown; no answer and no set show nothing.
  const previous = found?.exerciseId === exerciseId ? found.previous : null;
  const label = previousSetLabel(previous, routine?.name ?? null);
  if (!previous || !label) return null;
  const params = { date: shortDate(previous.sessionDate, today), set: setSummary(previous) };
  const text =
    label === 'routine'
      ? tPreviousSet('strength.previousSet.routine', { ...params, routine: routine?.name ?? '' })
      : label === 'other_routine'
        ? tPreviousSet('strength.previousSet.otherRoutine', params)
        : tPreviousSet('strength.previousSet.unnamed', params);
  return <p className="strength__cue">{text}</p>;
}

export const previousSetParts = { Label: PreviousSetLabel };
export type PreviousSetParts = typeof previousSetParts;
