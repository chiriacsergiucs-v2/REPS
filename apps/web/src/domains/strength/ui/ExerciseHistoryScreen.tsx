// SCR-060 Exercise history (F-055; ADR-029, D-495..D-500; screens.md): the client's own confirmed sets of one exercise,
// newest session first, each with its estimated one-rep max labelled with the model and its version. Everything is
// computed on read from `listExerciseSessions` (C-ST-12 for one exercise, Task 782: the sessions that hold the exercise,
// with only its sets, so the whole history is not read); nothing is stored, the raw set is shown unchanged and a set without an
// estimate shows none, never a zero (AC-F055-02). Owner-only: a trainer never reaches this screen (BR-025, D-500).
// Personal records (F-096, WP-100) and the progress graph (F-097, WP-101) join this screen through optional slots.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { formatDecimal, t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { civilDateAt, type CivilDate } from '@reps/shared/time';
import { tReassign } from '@reps/i18n/reassign';
import { Button, EmptyState, LoadingState, useDocumentTitle, ReadError } from '../../../ui-kit/index.ts';
import {
  exerciseRows,
  EPLEY_MODEL,
  estimateForSet,
  type ExerciseRecords,
  type OneRepMaxEstimate,
  type ProgressPoint,
  type WorkoutSession,
} from '@reps/domain-strength/model';
import { setSummary, shortDate, type StrengthContext } from './shared.tsx';
import type { EffortParts } from './effort.tsx';
import './strength.css';

/** "116,67 kg": the estimate in ro-RO notation with the unit of the set (BR-015: never converted). */
function estimateValue(estimate: OneRepMaxEstimate): string {
  return `${formatDecimal(estimate.value)} ${estimate.unit}`;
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

/** Sets drawn at a time; records and the graph still come from the whole history. */
const PAGE = 50;

export function ExerciseHistoryScreen({
  ctx,
  exerciseId,
  records: slot,
  progress,
  About,
  effort,
}: {
  ctx: StrengthContext;
  exerciseId: Uuid;
  records?: RecordsSlot | undefined;
  progress?: ProgressSlot | undefined;
  /** F-050 parts (the read-only rating), passed only by a build that enables it (T-201). */
  effort?: EffortParts | undefined;
  /** The catalog detail of the exercise (C-ST-52), given by the shell only while F-007 is enabled. */
  About?: ((props: { ctx: StrengthContext; exerciseId: Uuid }) => ReactElement | null) | undefined;
}): ReactElement {
  const { data, nav, now, zone, sessionEnded } = ctx;
  const [sessions, setSessions] = useState<WorkoutSession[] | 'loading' | 'failed'>('loading');
  const today = civilDateAt(now(), zone);

  const [attempt, setAttempt] = useState(0);
  const [shown, setShown] = useState(PAGE);
  const loaded = Array.isArray(sessions) ? sessions : null;
  const rows = useMemo(() => (loaded ? exerciseRows(loaded, exerciseId) : []), [loaded, exerciseId]);
  const records = useMemo(
    () => (slot && loaded ? slot.compute({ exerciseId, sessions: loaded }) : null),
    [slot, loaded, exerciseId],
  );
  const points = useMemo(
    () => (progress && loaded ? progress.compute({ exerciseId, sessions: loaded }) : []),
    [progress, loaded, exerciseId],
  );
  const named = rows[0]?.set.exerciseName;
  // The model of the estimates is named once, below the sets that carry one.
  const model = rows
    .slice(0, shown)
    .reduce<OneRepMaxEstimate | null>((found, r) => found ?? estimateForSet(r.set), null);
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

  const ready = loaded !== null;
  // One tree for the three states, so About stays mounted and reads beside the sessions; it shows with the rows.
  return (
    <section className="strength">
      {sessions === 'loading' ? (
        <LoadingState rows={3} />
      ) : (
        <h1 tabIndex={-1} className="screen__title">
          {named ?? t('exerciseHistory.title')}
        </h1>
      )}
      {About ? (
        <div className="strength__about" hidden={!ready}>
          <About ctx={ctx} exerciseId={exerciseId} />
        </div>
      ) : null}
      {sessions === 'failed' ? (
        <ReadError
          text={t('error.generic')}
          onRetry={() => {
            setSessions('loading');
            setAttempt((n) => n + 1);
          }}
        />
      ) : null}
      {!ready ? null : rows.length === 0 ? (
        <EmptyState text={t('exerciseHistory.empty')} />
      ) : (
        <>
          {slot && records ? <slot.Section records={records} today={today} /> : null}
          {progress ? (
            <progress.Graph
              points={points}
              today={today}
              onOpen={(id) => {
                nav.go(nav.session(id as Uuid));
              }}
            />
          ) : null}
          <div className="card">
            <h2 className="card__title">{t('exerciseHistory.sets')}</h2>
            <ol className="strength__sets">
              {rows.slice(0, shown).map(({ session, set }, index) => {
                const estimate = estimateForSet(set);
                // Newest session first: the date heads the first set of each session.
                const first = rows[index - 1]?.session.id !== session.id;
                return (
                  <li key={set.id} className="strength__set strength__set--history">
                    {first ? (
                      <a className="link strength__set-date" href={nav.href(nav.session(session.id))}>
                        {shortDate(session.sessionDate, today)}
                      </a>
                    ) : null}
                    <span>{setSummary(set)}</span>
                    {effort ? <effort.Marker set={set} /> : null}
                    {records?.newRecordSetIds.has(set.id) ? (
                      <strong className="strength__new-record">{t('exerciseHistory.newRecord')}</strong>
                    ) : null}
                    {estimate ? (
                      <span className="strength__estimate">
                        <span>{t('exerciseHistory.estimateShort')}</span> <span>{estimateValue(estimate)}</span>
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ol>
            {model ? (
              <p className="strength__footnote">
                {t('exerciseHistory.estimate', { model: EPLEY_MODEL.name, version: `v${model.version}` })}
              </p>
            ) : null}
            {rows.length > shown ? (
              <div className="btn-group btn-group--stack">
                <Button variant="secondary" onPress={() => setShown((n) => n + PAGE)}>
                  {t('workouts.loadMore')}
                </Button>
              </div>
            ) : null}
          </div>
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
