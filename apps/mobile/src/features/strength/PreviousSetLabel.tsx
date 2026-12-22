// The labelled previous set of the native set row (Task 201; web: ui/previous-set.tsx). Shown only with F-057. No routine
// entity exists yet, so no caller passes a routine (Question 128).
import { previousSetLabel, readPreviousSet, type PreviousSet } from '@reps/domain-strength';
import { tPreviousSet } from '@reps/i18n/w4strength';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { setSummary, shortDate } from './shared.ts';

export function PreviousSetLabel({
  exerciseId,
  routine,
  today,
}: {
  exerciseId: Uuid;
  routine?: { id: Uuid; name: string } | undefined;
  today: CivilDate;
}) {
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
  return <AppText color="muted">{text}</AppText>;
}
