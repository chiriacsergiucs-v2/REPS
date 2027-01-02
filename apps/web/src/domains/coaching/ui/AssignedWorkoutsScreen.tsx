// SCR-126 Assigned workouts (client; Task 1021, F-011): what trainers assigned, grouped by the week it was originally
// assigned (Question 867: a moved workout still counts there), each with its own version's exercises. Read only; the
// database answers only assignments of an accepted relationship (ADR-009).
import { useCallback, type ReactElement } from 'react';
import type { AssignedWorkout, CoachingPlans, PlanExercise } from '@reps/domain-coaching';
import { formatCivilDate, formatDecimal, pluralText } from '@reps/i18n';
import { tS4 } from '@reps/i18n/screens-s4';
import type { AccountId } from '@reps/shared/ids';
import {
  EmptyState,
  HeroImage,
  Icon,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  useLoad,
} from '../../../ui-kit/index.ts';
import './coaching.css';
import '../../../ui-kit/screens/b12.css';

const exerciseText = (e: PlanExercise): string => {
  const params = {
    name: e.name,
    sets: pluralText(tS4('assigned.sets', { n: String(e.sets) }), Number(e.sets)),
    reps: pluralText(tS4('assigned.reps', { n: String(e.reps) }), Number(e.reps)),
  };
  return e.loadKg
    ? tS4('assigned.exerciseLoad', { ...params, load: formatDecimal(e.loadKg) })
    : tS4('assigned.exercise', params);
};

export function AssignedWorkoutsScreen({
  data,
  accountId,
  workoutsHref,
}: {
  data: CoachingPlans;
  accountId: AccountId;
  /** The workouts screen, the next step when nothing is assigned; absent when the build has none. */
  workoutsHref?: string;
}): ReactElement {
  const read = useCallback(() => data.listAssignedWorkouts({ clientId: accountId }), [data, accountId]);
  const [loaded, reload] = useLoad(read);
  const weeks = new Map<AssignedWorkout['countedWeek'], AssignedWorkout[]>();
  if (loaded.status === 'ready') {
    for (const workout of [...loaded.value].sort((a, b) => b.countedWeek.localeCompare(a.countedWeek))) {
      weeks.set(workout.countedWeek, [...(weeks.get(workout.countedWeek) ?? []), workout]);
    }
  }
  return (
    <div className="screen coaching assigned">
      <div className="screen-header">
        <div className="screen-header__text">
          <p className="assigned__chip">
            <Icon name="people" />
            {tS4('assigned.fromTrainer')}
          </p>
          <ScreenTitle>{tS4('assigned.title')}</ScreenTitle>
        </div>
        <HeroImage art="antrenamente-primite" variant="thumb" />
      </div>
      {loaded.status === 'loading' ? <LoadingState rows={3} /> : null}
      {loaded.status === 'error' ? <ReadError text={readFailureText(loaded.error)} onRetry={reload} /> : null}
      {loaded.status === 'ready' && loaded.value.length === 0 ? (
        <EmptyState
          text={tS4('assigned.empty')}
          action={
            workoutsHref ? (
              <a className="link" href={workoutsHref}>
                {tS4('assigned.emptyAction')}
              </a>
            ) : null
          }
        />
      ) : null}
      {[...weeks].map(([week, workouts]) => (
        <section key={week} className="coaching__composer" aria-labelledby={'week-' + week}>
          <div className="assigned__week">
            <h2 id={'week-' + week}>{tS4('assigned.week', { date: formatCivilDate(week, 'long') })}</h2>
            <span className="coaching__meta">
              {pluralText(tS4('assigned.count', { n: String(workouts.length) }), workouts.length)}
            </span>
          </div>
          {[...workouts]
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
            .map((w) => (
              <article key={w.id} className="card coaching__composer">
                <p className="assigned__chip">
                  <Icon name="calendar" />
                  {tS4('assigned.due', { date: formatCivilDate(w.dueDate) })}
                </p>
                {w.dueDate !== w.originalDueDate ? (
                  <p className="assigned__chip assigned__chip--fresh">
                    <Icon name="clock" />
                    {tS4('assigned.moved', { date: formatCivilDate(w.originalDueDate) })}
                  </p>
                ) : null}
                <h3 className="clients__name">{w.name}</h3>
                <ul className="coaching__exercises">
                  {w.content.exercises.map((e, index) => (
                    <li key={index} className="clients__name">
                      <Icon name="check" />
                      {exerciseText(e)}
                    </li>
                  ))}
                </ul>
                {w.content.note ? <p className="coaching__body">{w.content.note}</p> : null}
              </article>
            ))}
        </section>
      ))}
    </div>
  );
}
