// SCR-060 Exercise history (F-055; ADR-029, D-495..D-500; screens.md): the client's own confirmed sets of one exercise,
// newest session first, each with its estimated one-rep max labelled with the model and its version. Everything is
// computed on read from `listExerciseSessions` (C-ST-12 for one exercise, Task 782: the sessions that hold the exercise,
// with only its sets, so the whole history is not read); nothing is stored, the raw set is shown unchanged and a set without an
// estimate shows none, never a zero (AC-F055-02). Owner-only: a trainer never reaches this screen (BR-025, D-500).
// Personal records (F-096, WP-100) and the progress graph (F-097, WP-101) join this screen through optional slots.
import { useEffect, useState, type ReactElement } from 'react';
import { formatDecimal, t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { civilDateAt, type CivilDate } from '@reps/shared/time';
import { tReassign } from '@reps/i18n/reassign';
import { Button, EmptyState, LoadingState, useDocumentTitle } from '../../../ui-kit/index.ts';
import {
  EPLEY_MODEL,
  estimateForSet,
  type ExerciseRecords,
  type OneRepMaxEstimate,
  type PerformedSet,
  type ProgressPoint,
  type WorkoutSession,
} from '@reps/domain-strength/model';
import { setSummary, shortDate, type StrengthContext } from './shared.tsx';
import './strength.css';

type Row = { session: WorkoutSession; set: PerformedSet };

/** "116,67 kg": the estimate in ro-RO notation with the unit of the set (BR-015: never converted). */
function estimateValue(estimate: OneRepMaxEstimate): string {
  return `${formatDecimal(estimate.value)} ${estimate.unit}`;
}

/** The confirmed sets of one exercise, newest session first and, within a session, in set order. */
function rowsOf(sessions: ReadonlyArray<WorkoutSession>, exerciseId: Uuid): Row[] {
  return [...sessions]
    .filter((s) => s.deletedAt === null)
    .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate) || b.confirmedAt.localeCompare(a.confirmedAt))
    .flatMap((session) =>
      session.sets
        .filter((set) => set.exerciseId === exerciseId)
        .sort((a, b) => a.position - b.position)
        .map((set) => ({ session, set })),
    );
}

/**
 * F-096 (WP-100): the records of the exercise and their section. Given by the shell only when the feature is enabled, so
 * a build without it carries neither (T-201); the screen computes nothing about records on its own.
 */
export type RecordsSlot = {
  compute(input: { exerciseId: Uuid; sessions: ReadonlyArray<WorkoutSession> }): ExerciseRecords;
  Section: (props: { records: ExerciseRecords; today: CivilDate }) => ReactElement | null;
};

/** F-097 (WP-101): the progress series of the exercise and its graph, given by the shell only when the feature is enabled. */
export type ProgressSlot = {
  compute(input: { exerciseId: Uuid; sessions: ReadonlyArray<WorkoutSession> }): ProgressPoint[];
  Graph: (props: {
    points: ReadonlyArray<ProgressPoint>;
    today: CivilDate;
    onOpen(sessionId: string): void;
  }) => ReactElement | null;
};

export function ExerciseHistoryScreen({
  ctx,
  exerciseId,
  records: slot,
  progress,
}: {
  ctx: StrengthContext;
  exerciseId: Uuid;
  records?: RecordsSlot | undefined;
  progress?: ProgressSlot | undefined;
}): ReactElement {
  const { data, nav, now, zone, sessionEnded } = ctx;
  const [sessions, setSessions] = useState<WorkoutSession[] | 'loading' | 'failed'>('loading');
  const today = civilDateAt(now(), zone);

  const [attempt, setAttempt] = useState(0);
  const named = Array.isArray(sessions) ? rowsOf(sessions, exerciseId)[0]?.set.exerciseName : undefined;
  useDocumentTitle(sessions === 'loading' ? null : (named ?? t('exerciseHistory.title')));

  useEffect(() => {
    let live = true;
    void data.listExerciseSessions(exerciseId).then((r) => {
      if (!live) return;
      if (r.ok) setSessions(r.value);
      else if (r.error.kind === 'unauthenticated') sessionEnded();
      else setSessions('failed');
    });
    return () => {
      live = false;
    };
  }, [data, exerciseId, sessionEnded, attempt]);

  if (sessions === 'loading') return <LoadingState rows={3} />;
  if (sessions === 'failed') {
    return (
      <section className="strength">
        <h1 tabIndex={-1} className="screen__title">
          {t('exerciseHistory.title')}
        </h1>
        <p role="alert">{t('error.generic')}</p>
        <Button
          variant="secondary"
          onPress={() => {
            setSessions('loading');
            setAttempt((n) => n + 1);
          }}
        >
          {t('action.retry')}
        </Button>
      </section>
    );
  }

  const rows = rowsOf(sessions, exerciseId);
  const name = rows[0]?.set.exerciseName;
  const records = slot ? slot.compute({ exerciseId, sessions }) : null;
  return (
    <section className="strength">
      <h1 tabIndex={-1} className="screen__title">
        {name ?? t('exerciseHistory.title')}
      </h1>
      {rows.length === 0 ? (
        <EmptyState text={t('exerciseHistory.empty')} />
      ) : (
        <>
          {slot && records ? <slot.Section records={records} today={today} /> : null}
          {progress ? (
            <progress.Graph
              points={progress.compute({ exerciseId, sessions })}
              today={today}
              onOpen={(id) => {
                nav.go(nav.session(id as Uuid));
              }}
            />
          ) : null}
          <h2>{t('exerciseHistory.sets')}</h2>
          <ol className="strength__sets">
            {rows.map(({ session, set }) => {
              const estimate = estimateForSet(set);
              return (
                <li key={set.id} className="strength__set strength__set--history">
                  <a className="link" href={nav.href(nav.session(session.id))}>
                    {shortDate(session.sessionDate, today)}
                  </a>
                  <span>{setSummary(set)}</span>
                  {records?.newRecordSetIds.has(set.id) ? (
                    <strong className="strength__new-record">{t('exerciseHistory.newRecord')}</strong>
                  ) : null}
                  {estimate ? (
                    <span className="strength__estimate">
                      <span>
                        {t('exerciseHistory.estimate', {
                          model: EPLEY_MODEL.name,
                          version: `v${estimate.version}`,
                        })}
                      </span>{' '}
                      <span>{estimateValue(estimate)}</span>
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>
          {nav.reassign ? (
            <a className="link" href={nav.href(nav.reassign(exerciseId))}>
              {tReassign('strength.reassign.link')}
            </a>
          ) : null}
        </>
      )}
    </section>
  );
}
