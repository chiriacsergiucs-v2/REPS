// The question after a finished workout that followed a routine (F-058, Task 340; web: routine-keep.tsx): which changes
// stay in the routine. Nothing is ticked and nothing changes unless the person keeps it.
import {
  canKeepChanges,
  changeKey,
  changeText,
  chosenLines,
  keepProblem,
  type KeepOffer,
} from '@reps/app-core/routine-keep';
import { backendRoutineServer, type KeepRoutineError, type Routine } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import { tRoutineKeep } from '@reps/i18n/routine-keep';
import type { AccountId } from '@reps/shared/ids';
import { AppText, BottomSheet, Button, Checkbox, ErrorCaption, StatusBanner } from '@reps/ui-native';
import { useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useSingleFlight } from '../use-single-flight.ts';

export function RoutineKeepSheet(props: {
  offer: KeepOffer;
  accountId: AccountId;
  onLeave: () => void;
  onSessionEnded: () => void;
}) {
  const { offer, accountId, onLeave, onSessionEnded } = props;
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set<string>());
  const [problem, setProblem] = useState<{ text: string; final: boolean } | null>(null);
  // An unanswered send may have been applied: the retry sends the same changes.
  const [unanswered, setUnanswered] = useState(false);
  const [kept, setKept] = useState(false);
  const [busy, once] = useSingleFlight();
  const mine = canKeepChanges(offer.routine, accountId);
  const asking = mine && !problem?.final && !kept;

  const close = () => {
    if (!busy) onLeave();
  };

  const toggle = (key: string, on: boolean) => {
    const next = new Set(ticked);
    if (on) next.add(key);
    else next.delete(key);
    setTicked(next);
    setProblem(null);
  };

  const keep = async () => {
    const lines = chosenLines(offer, ticked);
    if (!lines.ok) return setProblem({ text: lines.error, final: false });
    setProblem(null);
    const input = {
      routineId: offer.routine.id,
      baseRevision: offer.routine.revision,
      sessionId: offer.sessionId,
      lines: lines.value,
    };
    const done = await runWithPending<Pick<Routine, 'id' | 'revision'>, KeepRoutineError>(
      pendingKey(accountId, 'strength-keep-routine', offer.routine.id),
      input,
      (operationId) => backendRoutineServer.updateRoutineFromSession(input, { operationId, accountId }),
    );
    if (done.ok) return setKept(true);
    if (done.error.kind === 'unauthenticated') return onSessionEnded();
    // Offline sent nothing, so what was unanswered before stays so.
    if (done.error.kind !== 'offline') setUnanswered(done.error.kind === 'unconfirmed');
    setProblem(keepProblem(done.error));
  };

  return (
    <BottomSheet
      open
      title={tRoutineKeep('keep.title')}
      onClose={close}
      closeOnBackdrop={false}
      footer={
        <>
          {asking ? <Button label={tRoutineKeep('keep.save')} disabled={busy} onPress={() => once(keep)} /> : null}
          <Button
            variant="secondary"
            label={asking ? tRoutineKeep('keep.notNow') : t('action.close')}
            disabled={busy}
            onPress={close}
          />
        </>
      }
    >
      {kept ? (
        <StatusBanner message={tRoutineKeep('keep.done')} />
      ) : (
        <>
          <AppText>{tRoutineKeep('keep.saved', { name: offer.routine.name })}</AppText>
          <AppText color="muted">{tRoutineKeep(mine ? 'keep.choose' : 'keep.notAuthor')}</AppText>
          {offer.changes.map((change) => {
            const key = changeKey(change);
            return mine ? (
              <Checkbox
                key={key}
                label={changeText(change)}
                checked={ticked.has(key)}
                disabled={busy || unanswered || !asking}
                onChange={(on) => toggle(key, on)}
              />
            ) : (
              <AppText key={key}>{changeText(change)}</AppText>
            );
          })}
        </>
      )}
      {problem ? <ErrorCaption text={problem.text} /> : null}
    </BottomSheet>
  );
}
