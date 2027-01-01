// Starting a workout, free or following a routine (F-018, F-010): one start at a time; a draft that already exists opens
// SCR-029 (BR-022, D-315).
import { useRef, useState } from 'react';
import { t } from '@reps/i18n';
import type { DraftRoutine, WorkoutDraft } from '@reps/domain-strength/model';
import type { StrengthContext } from './shared.tsx';

export function useStartWorkout(ctx: StrengthContext, onProblem: (text: string) => void, onDiscarded?: () => void) {
  const { data, accountId, nav, now, zone } = ctx;
  const starting = useRef(false);
  const [conflict, setConflict] = useState<WorkoutDraft | null>(null);

  const start = async (routine?: DraftRoutine) => {
    // A second press while the draft is being made starts nothing.
    if (starting.current) return;
    starting.current = true;
    const started = await data.startDraft({ accountId, now: now(), zone, routine });
    starting.current = false;
    if (started.ok) return nav.go(nav.active);
    if (started.error.kind === 'session_active') return setConflict(started.error.draft);
    onProblem(
      started.error.kind === 'unreadable'
        ? t('workouts.draftUnreadable')
        : started.error.kind === 'id_unavailable'
          ? t('error.generic')
          : t('active.storageUnavailable'),
    );
  };

  const discardOther = async () => {
    if (!conflict) return;
    const done = await data.discardDraft(conflict);
    setConflict(null);
    if (!done.ok)
      return onProblem(t(done.error.kind === 'unconfirmed' ? 'active.unconfirmedNoDiscard' : 'active.discardFailed'));
    onDiscarded?.();
  };

  return { start, discardOther, conflict, dismiss: () => setConflict(null) };
}
