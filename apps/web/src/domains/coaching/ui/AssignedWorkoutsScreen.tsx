// SCR-126 Assigned workouts (client; Task 1021, F-011): what trainers assigned, grouped by the week it was originally
// assigned (Question 867: a moved workout still counts there), each with its own version's exercises. The
// client can move an upcoming one to another day (Task 1045, F-074); the database answers only assignments of an accepted
// relationship and decides what may move (ADR-009).
import { useCallback, useRef, useState, type ReactElement } from 'react';
import type { AssignedWorkout, CoachingPlans, PlanExercise } from '@reps/domain-coaching';
import { formatCivilDate, formatDecimal, pluralText, t } from '@reps/i18n';
import { tMoveAssignment } from '@reps/i18n/move-assignment';
import { tS4 } from '@reps/i18n/screens-s4';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { civilDateAt, deviceZone, parseCivilDate, type Instant } from '@reps/shared/time';
import {
  Button,
  CommandMessage,
  EmptyState,
  HeroImage,
  Icon,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  TextField,
  useFocusWhenLost,
  useLoad,
} from '../../../ui-kit/index.ts';
import { usePlanCommand } from './plan-run.ts';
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
  movable,
}: {
  data: CoachingPlans;
  accountId: AccountId;
  /** The workouts screen, the next step when nothing is assigned; absent when the build has none. */
  workoutsHref?: string;
  /** The build moves assigned workouts (F-074). */
  movable: boolean;
}): ReactElement {
  const read = useCallback(() => data.listAssignedWorkouts({ clientId: accountId }), [data, accountId]);
  const [loaded, reload] = useLoad(read);
  const today = civilDateAt(new Date().toISOString() as Instant, deviceZone());
  const command = usePlanCommand(accountId);
  const [moving, setMoving] = useState<{ id: Uuid; day: string } | null>(null);
  // The workout the last message is about: it is shown in that card.
  const [aimed, setAimed] = useState<Uuid | null>(null);
  const opened = useRef<Uuid | null>(null);
  useFocusWhenLost(moving?.id ?? '', () => {
    const card = document.querySelector<HTMLElement>(`[data-row="${opened.current}"]`);
    return card?.querySelector('button') ?? card;
  });

  const open = (workout: AssignedWorkout): void => {
    if (command.busy) return;
    opened.current = workout.id;
    setAimed(workout.id);
    command.setMessage(null);
    setMoving({ id: workout.id, day: workout.dueDate });
  };

  const move = async (workout: AssignedWorkout, day: string): Promise<void> => {
    const date = parseCivilDate(day);
    if (!date.ok) return command.setMessage({ tone: 'error', text: tS4('assign.needDate') });
    if (date.value === workout.dueDate) {
      command.setMessage(null);
      return setMoving(null);
    }
    if (date.value < today) return command.setMessage({ tone: 'error', text: tMoveAssignment('move.beforeToday') });
    const input = { assignmentId: workout.id, dueDate: date.value };
    const done = await command.run(
      'coaching_move_assignment',
      workout.id,
      input,
      (operationId) => data.moveAssignment(input, { operationId, accountId }),
      tMoveAssignment('move.done', { name: workout.name, date: formatCivilDate(date.value) }),
      reload,
      (error) => {
        if (error.kind !== 'invalid' || error.field !== 'assignmentId' || error.code !== 'past') return undefined;
        setMoving(null);
        reload();
        return tMoveAssignment('move.past');
      },
    );
    if (done) {
      setMoving(null);
      reload();
    }
  };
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
              <article key={w.id} data-row={w.id} tabIndex={-1} className="card coaching__composer">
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
                {movable && moving?.id === w.id ? (
                  <form
                    noValidate
                    className="coaching__composer"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void move(w, moving.day);
                    }}
                  >
                    <TextField
                      type="date"
                      label={tMoveAssignment('move.day')}
                      value={moving.day}
                      onChange={(day) => setMoving({ id: w.id, day })}
                      hint={tMoveAssignment('move.weekStays')}
                      autoFocus
                    />
                    <Button variant="primary" type="submit" busy={command.busy}>
                      {t('action.save')}
                    </Button>
                    <Button
                      variant="secondary"
                      locked={command.busy}
                      onPress={() => {
                        command.setMessage(null);
                        setMoving(null);
                      }}
                    >
                      {t('action.cancel')}
                    </Button>
                  </form>
                ) : movable && w.dueDate >= today ? (
                  <Button
                    variant="secondary"
                    accessibleName={tMoveAssignment('move.openNamed', {
                      name: w.name,
                      date: formatCivilDate(w.dueDate),
                    })}
                    onPress={() => open(w)}
                  >
                    {tMoveAssignment('move.open')}
                  </Button>
                ) : null}
                {movable && (w.dueDate >= today || aimed === w.id) ? (
                  <CommandMessage message={aimed === w.id ? command.message : null} />
                ) : null}
              </article>
            ))}
        </section>
      ))}
    </div>
  );
}
