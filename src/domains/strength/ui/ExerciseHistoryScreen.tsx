// SCR-060 Exercise history (F-055; ADR-029, D-495..D-500; screens.md): the client's own confirmed sets of one exercise,
// newest session first, each with its estimated one-rep max labelled with the model and its version. Everything is
// computed on read from `listSessions` (C-ST-12); nothing is stored, the raw set is shown unchanged and a set without an
// estimate shows none, never a zero (AC-F055-02). Owner-only: a trainer never reaches this screen (BR-025, D-500).
// Personal records (F-096, WP-100) and the progress graph (F-097, WP-101) join this screen through optional slots.
import { useEffect, useState, type ReactElement } from 'react';
import { formatDecimal, t } from '../../../platform/i18n/index.ts';
import type { Uuid } from '../../../shared/ids.ts';
import { civilDateAt, type CivilDate } from '../../../shared/time.ts';
import { EmptyState, ErrorState, LoadingState, StatusTag } from '../../../ui-kit/index.ts';
import {
  EPLEY_MODEL,
  estimateForSet,
  type ExerciseRecords,
  type OneRepMaxEstimate,
  type PerformedSet,
  type ProgressPoint,
  type WorkoutSession,
} from '../model/index.ts';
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

  useEffect(() => {
    let live = true;
    void data.listSessions(null, null).then((r) => {
      if (!live) return;
      if (r.ok) setSessions(r.value);
      else if (r.error.kind === 'unauthenticated') sessionEnded();
      else setSessions('failed');
    });
    return () => {
      live = false;
    };
  }, [data, sessionEnded, attempt]);

  if (sessions === 'loading') {
    return (
      <section className="strength">
        <h1 tabIndex={-1} className="screen__title">
          {t('exerciseHistory.title')}
        </h1>
        <LoadingState rows={3} />
      </section>
    );
  }
  if (sessions === 'failed') {
    return (
      <section className="strength">
        <h1 tabIndex={-1} className="screen__title">
          {t('exerciseHistory.title')}
        </h1>
        <ErrorState
          onRetry={() => {
            setSessions('loading');
            setAttempt((n) => n + 1);
          }}
        />
      </section>
    );
  }

  const rows = rowsOf(sessions, exerciseId);
  const name = rows[0]?.set.exerciseName;
  const records = slot ? slot.compute({ exerciseId, sessions }) : null;
  return (
    <section className="strength strength--wide">
      <h1 tabIndex={-1} className="screen__title">
        {name ?? t('exerciseHistory.title')}
      </h1>
      {rows.length === 0 ? (
        <EmptyState text={t('exerciseHistory.empty')} />
      ) : (
        <div className="strength__history">
          <div className="strength__pane">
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
          </div>
          <div className="strength__pane">
            <h2>{t('exerciseHistory.sets')}</h2>
            <ol className="strength__sets">
              {rows.map(({ session, set }) => {
                const estimate = estimateForSet(set);
                return (
                  <li key={set.id} className="strength__set strength__set--history">
                    <a className="link" href={nav.href(nav.session(session.id))}>
                      {shortDate(session.sessionDate, today)}
                    </a>
                    <span className="num">{setSummary(set)}</span>
                    {records?.newRecordSetIds.has(set.id) ? (
                      <span className="strength__new-record">
                        <StatusTag tone="ok" text={t('exerciseHistory.newRecord')} />
                      </span>
                    ) : null}
                    {estimate ? (
                      <span className="strength__estimate">
                        <span>
                          {t('exerciseHistory.estimate', {
                            model: EPLEY_MODEL.name,
                            version: `v${estimate.version}`,
                          })}
                        </span>{' '}
                        <span className="num">{estimateValue(estimate)}</span>
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
