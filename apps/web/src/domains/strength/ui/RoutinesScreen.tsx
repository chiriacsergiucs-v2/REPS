// Personal routines (F-010, Task 767): the athlete's routines with their day and each exercise's sets, repetitions and
// rest, and their deletion. Each opens in the editor, and so does a new one.
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { draftRoutineOf } from '@reps/app-core/strength';
import { tRoutines } from '@reps/i18n/routines';
import type { Uuid } from '@reps/shared/ids';
import type { RoutineServer } from '@reps/domain-strength';
import type { Routine, RoutineLine } from '@reps/domain-strength/model';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ListRow,
  LoadingState,
  ReadError,
  useDocumentTitle,
  useFocusAfterRemoval,
  useToast,
} from '../../../ui-kit/index.ts';
import { ResumeOrDiscardDialog } from './ResumeOrDiscardDialog.tsx';
import { baseCommandMessage, Problem, sendOnce, type StrengthContext } from './shared.tsx';
import { useStartWorkout } from './useStartWorkout.ts';
import './strength.css';

const lineText = ({ targetSets, repsLow, repsHigh, restSeconds, hold }: RoutineLine): string =>
  [
    tRoutines(hold ? 'routines.holdLine' : 'routines.line', {
      sets: String(targetSets),
      reps: repsLow === repsHigh ? String(repsLow) : `${repsLow}–${repsHigh}`,
    }),
    restSeconds === null ? null : tRoutines('routines.rest', { seconds: String(restSeconds) }),
  ]
    .filter(Boolean)
    .join(' · ');

const cardId = ({ id }: Routine): string => `routine-${id}`;

export function RoutinesScreen({
  ctx,
  server,
  editPath,
}: {
  ctx: StrengthContext;
  server: RoutineServer;
  /** The editor of a routine; null = a new one. */
  editPath: (id: Uuid | null) => string;
}): ReactElement {
  const { accountId, sessionEnded } = ctx;
  const toast = useToast();
  useDocumentTitle(tRoutines('routines.title'));
  const [routines, setRoutines] = useState<Routine[] | 'loading' | 'failed'>('loading');
  const [confirm, setConfirm] = useState<Routine | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const watchRemoval = useFocusAfterRemoval();
  const starter = useStartWorkout(ctx, setProblem);

  const load = useCallback(async () => {
    const found = await server.listRoutines();
    setRoutines(found.ok ? found.value : 'failed');
  }, [server]);
  useEffect(() => {
    let live = true;
    void server.listRoutines().then((found) => live && setRoutines(found.ok ? found.value : 'failed'));
    return () => {
      live = false;
    };
  }, [server]);

  const remove = async (routine: Routine) => {
    setConfirm(null);
    setProblem(null);
    const input = { routineId: routine.id, baseRevision: routine.revision };
    const done = await sendOnce(accountId, 'deleteRoutine', input, (o) => server.deleteRoutine(input, o));
    if (done.ok) {
      toast.show({ text: tRoutines('routines.deleted'), tone: 'info' });
      watchRemoval(document.getElementById(cardId(routine)), () => document.querySelector<HTMLElement>('main h1'));
      return load();
    }
    const { error } = done;
    if (error.kind === 'unauthenticated') sessionEnded();
    if (error.kind === 'stale_revision' || error.kind === 'not_found') {
      await load();
      return setProblem(tRoutines('routines.stale'));
    }
    setProblem(t(baseCommandMessage(error) ?? 'error.generic'));
  };

  return (
    <section className="strength">
      <h1 tabIndex={-1} className="screen__title">
        {tRoutines('routines.title')}
      </h1>
      <Problem text={problem} />
      <Button variant="primary" icon="plus" onPress={() => ctx.nav.go(editPath(null))}>
        {tRoutines('routines.new')}
      </Button>
      {routines === 'loading' ? <LoadingState rows={3} /> : null}
      {routines === 'failed' ? (
        <ReadError
          text={tRoutines('routines.loadFailed')}
          onRetry={() => {
            setRoutines('loading');
            void load();
          }}
        />
      ) : null}
      {Array.isArray(routines) && routines.length === 0 ? <EmptyState text={tRoutines('routines.empty')} /> : null}
      {Array.isArray(routines)
        ? routines.map((routine) => (
            <section key={routine.id} id={cardId(routine)} className="strength__card">
              <h2>{routine.name}</h2>
              <p>
                {routine.weekday === null ? tRoutines('routines.noDay') : tRoutines(`routines.day.${routine.weekday}`)}
              </p>
              <ul className="strength__list">
                {routine.lines.map((line, index) => (
                  <li key={index}>
                    <ListRow title={line.exerciseName} meta={lineText(line)} />
                  </li>
                ))}
              </ul>
              <Button
                variant="secondary"
                accessibleName={tRoutines('routines.startNamed', { name: routine.name })}
                onPress={() => void starter.start(draftRoutineOf(routine))}
              >
                {tRoutines('routines.start')}
              </Button>
              <Button
                variant="text"
                accessibleName={tRoutines('routines.editNamed', { name: routine.name })}
                onPress={() => ctx.nav.go(editPath(routine.id))}
              >
                {tRoutines('routines.edit')}
              </Button>
              <Button
                variant="text"
                accessibleName={tRoutines('routines.deleteNamed', { name: routine.name })}
                onPress={() => setConfirm(routine)}
              >
                {tRoutines('routines.delete')}
              </Button>
            </section>
          ))
        : null}
      <ResumeOrDiscardDialog
        open={starter.conflict !== null}
        unconfirmed={starter.conflict?.status === 'unconfirmed'}
        onContinue={() => ctx.nav.go(ctx.nav.active)}
        onDiscard={() => void starter.discardOther()}
        onClose={starter.dismiss}
      />
      <ConfirmDialog
        open={confirm !== null}
        title={tRoutines('routines.deleteTitle')}
        {...(confirm ? { body: confirm.name } : {})}
        confirmLabel={tRoutines('routines.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => confirm && void remove(confirm)}
        onCancel={() => setConfirm(null)}
      />
    </section>
  );
}
