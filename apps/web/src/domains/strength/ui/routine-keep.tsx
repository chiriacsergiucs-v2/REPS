// The question after a finished workout that followed a routine (F-058, Task 340): which changes stay in the routine.
// Nothing is ticked and nothing changes unless the person keeps it. Passed to the screen only by a build that enables
// F-058 (T-201).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import {
  canKeepChanges,
  changeKey,
  changeText,
  chosenLines,
  keepOffer,
  keepProblem,
  type KeepOffer,
} from '@reps/app-core/routine-keep';
import { tRoutineKeep } from '@reps/i18n/routine-keep';
import { backendRoutineServer, type WorkoutDraft } from '@reps/domain-strength';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { Button, Checkbox, Dialog } from '../../../ui-kit/index.ts';
import { Problem, sendOnce } from './shared.tsx';

type DialogProps = {
  offer: KeepOffer;
  accountId: AccountId;
  /** `note` is the confirmation to show once the dialog is gone; none when nothing was kept. */
  onLeave: (note?: string) => void;
  onSessionEnded: () => void;
};

export type RoutineKeepParts = {
  offer: (draft: WorkoutDraft, sessionId: Uuid) => Promise<KeepOffer | null>;
  Dialog: (props: DialogProps) => ReactElement;
};

function KeepDialog({ offer, accountId, onLeave, onSessionEnded }: DialogProps): ReactElement {
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set<string>());
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ text: string; final: boolean } | null>(null);
  // An unanswered send may have been applied: the retry sends the same changes.
  const [unanswered, setUnanswered] = useState(false);
  const sending = useRef(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const mine = canKeepChanges(offer.routine, accountId);
  const asking = mine && !problem?.final;

  // The keep button is gone after a final refusal: its focus goes to the one button left.
  useEffect(() => {
    if (problem?.final) closeButton.current?.focus();
  }, [problem]);

  const close = () => {
    if (!sending.current) onLeave();
  };

  const toggle = (key: string, on: boolean) => {
    const next = new Set(ticked);
    if (on) next.add(key);
    else next.delete(key);
    setTicked(next);
    setProblem(null);
  };

  const keep = async () => {
    if (sending.current) return;
    const lines = chosenLines(offer, ticked);
    if (!lines.ok) return setProblem({ text: lines.error, final: false });
    sending.current = true;
    setBusy(true);
    setProblem(null);
    const input = {
      routineId: offer.routine.id,
      baseRevision: offer.routine.revision,
      sessionId: offer.sessionId,
      lines: lines.value,
    };
    const done = await sendOnce(accountId, 'keepRoutine', input, (o) =>
      backendRoutineServer.updateRoutineFromSession(input, o),
    );
    sending.current = false;
    setBusy(false);
    if (done.ok) return onLeave(tRoutineKeep('keep.done'));
    if (done.error.kind === 'unauthenticated') return onSessionEnded();
    // Offline sent nothing, so what was unanswered before stays so.
    if (done.error.kind !== 'offline') setUnanswered(done.error.kind === 'unconfirmed');
    setProblem(keepProblem(done.error));
  };

  return (
    <Dialog
      open
      title={tRoutineKeep('keep.title')}
      onClose={close}
      // Dirty so that the system Back goes through `close` too, which waits for the send and for the history step.
      dirty
      onDiscardRequest={close}
      hideClose
      footer={
        <>
          {asking ? (
            <Button variant="primary" busy={busy} onPress={() => void keep()}>
              {tRoutineKeep('keep.save')}
            </Button>
          ) : null}
          <Button variant="secondary" locked={busy} buttonRef={closeButton} onPress={close}>
            {asking ? tRoutineKeep('keep.notNow') : t('action.close')}
          </Button>
        </>
      }
    >
      <p>{tRoutineKeep('keep.saved', { name: offer.routine.name })}</p>
      {mine ? (
        <>
          <p>{tRoutineKeep('keep.choose')}</p>
          {offer.changes.map((change) => {
            const key = changeKey(change);
            return (
              <Checkbox
                key={key}
                label={changeText(change)}
                checked={ticked.has(key)}
                locked={busy || unanswered || !asking}
                onChange={(on) => toggle(key, on)}
              />
            );
          })}
        </>
      ) : (
        <>
          <p>{tRoutineKeep('keep.notAuthor')}</p>
          <ul>
            {offer.changes.map((change) => (
              <li key={changeKey(change)}>{changeText(change)}</li>
            ))}
          </ul>
        </>
      )}
      <Problem text={problem?.text ?? null} />
    </Dialog>
  );
}

export const routineKeepParts: RoutineKeepParts = { offer: keepOffer, Dialog: KeepDialog };
