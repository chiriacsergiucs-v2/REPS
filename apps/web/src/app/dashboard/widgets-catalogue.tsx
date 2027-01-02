// The catalogue's client-home widgets that had no type yet (F-098, ADR-053): goals, water, fasting, add food, last
// session, workout calendar, personal records, exercise progress and the trainer-note link. Each uses only an existing
// read or section of its feature and loads, empties and fails on its own (AC-F098-06). Water and fasting are the food
// day's own sections, so a command, its refusal and its typed value behave as on SCR-011. Loaded with
// `client-home-more.tsx`. Texts: `ro-widgets.ts`.
import { goalsSummaryView, readGoalsSummary } from '@reps/app-core/dashboard-food';
import {
  calendarRange,
  comparableProgress,
  exerciseName,
  progressReadFrom,
  readRecordRows,
  readSessionsWithExercises,
  sessionSummaryText,
  trainedExercises,
} from '@reps/app-core/dashboard-strength';
import { PERIODS } from '@reps/app-core/training-progress';
import { useState, type ReactElement, type ReactNode } from 'react';
import { formatCivilDate, formatDecimal, LOCALE, pluralText } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import type { Uuid } from '@reps/shared/ids';
import { addDays, type CivilDate } from '@reps/shared/time';
import { EnergyGoal, FastingSection, WaterSection } from '../../domains/food/widgets.ts';
import type { Exercise, WorkoutSession } from '@reps/domain-strength';
import { EmptyState, LineChart, ListRow, MacroBar, type ChartPoint } from '../../ui-kit/index.ts';
import { useFoodContext } from '../context-food.ts';
import { useStrengthContext } from '../context-strength.ts';
import { useServices } from '../services.tsx';
import { useToday } from '../use-today.ts';
import { Loaded } from './loaded.tsx';

const link = (to: string, label: string): ReactNode => (
  <ul className="list">
    <li>
      <ListRow to={to} title={label} />
    </li>
  </ul>
);

/** F-093: the day's energy ring and the three macros against the person's own goal (BR-025 keeps a trainer's apart). */
export function GoalsSummary(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  const query = { date: ctx.today, accountId: ctx.accountId };
  return (
    <Loaded key={ctx.today} read={() => readGoalsSummary(ctx.data, query)}>
      {(read) => {
        const { energy, macros } = goalsSummaryView(read, ctx.today);
        return (
          <>
            {energy ? <EnergyGoal {...energy} /> : <EmptyState text={tWidgets('widgets.goals.unset')} />}
            {macros.map(({ macro, ...bar }) => (
              <MacroBar key={macro} {...bar} />
            ))}
            {link(ctx.nav.href(ctx.nav.goals()), tWidgets(energy ? 'widgets.goals.open' : 'widgets.goals.set'))}
          </>
        );
      }}
    </Loaded>
  );
}

/** F-091: the food day's water section on today. */
export function WaterToday(): ReactElement | null {
  const ctx = useFoodContext();
  return ctx ? <WaterSection {...ctx} date={ctx.today} embedded /> : null;
}

/** F-092: the food day's fasting section. */
export function Fasting(): ReactElement | null {
  const ctx = useFoodContext();
  return ctx ? <FastingSection {...ctx} embedded /> : null;
}

/** F-017: opens the existing add-food screen on today; nothing is written until the person saves there. */
export function AddFood(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return <>{link(ctx.nav.href(ctx.nav.add({ date: ctx.today })), tWidgets('widgets.addFood.action'))}</>;
}

/** F-018: the newest confirmed session (`listSessions`). */
export function LastSession(): ReactElement | null {
  const ctx = useStrengthContext();
  if (!ctx) return null;
  return (
    <Loaded read={() => ctx.data.listSessions(null, null, 1)}>
      {(sessions) => {
        const last = sessions[0];
        return last ? (
          <>
            <p>
              <strong className="widget__metric">{formatCivilDate(last.sessionDate, 'dayMonth')}</strong>{' '}
              {sessionSummaryText(last)}
            </p>
            {link(ctx.nav.href(ctx.nav.session(last.id)), tWidgets('widgets.last.open'))}
          </>
        ) : (
          <EmptyState text={tWidgets('widgets.sessions.empty')} />
        );
      }}
    </Loaded>
  );
}

const weekdayLetter = (day: CivilDate): string =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'narrow' }).format(new Date(`${day}T00:00:00Z`));

/** F-045: the trained days of the current week (M) or of the last five weeks (L), from Monday; text, not colour only. */
export function WorkoutCalendar({ large }: { large: boolean }): ReactElement | null {
  const ctx = useStrengthContext();
  const { now, data } = useServices();
  const today = useToday(now, ctx?.zone ?? data.zone);
  if (!ctx) return null;
  const { monday, from, to } = calendarRange(today, large);
  const days = Array.from({ length: large ? 35 : 7 }, (_, i) => addDays(from, i));
  return (
    <Loaded key={[large, from, to].join()} read={() => ctx.data.listSessions(from, to)}>
      {(sessions) => {
        const trained = new Set(sessions.map((s) => s.sessionDate));
        const thisWeek = sessions.filter((s) => s.sessionDate >= monday).length;
        return (
          <>
            <ol className={large ? 'widget__calendar' : 'widget__calendar widget__calendar--week'}>
              {days.map((day) => (
                <li
                  key={day}
                  className={trained.has(day) ? 'widget__day widget__day--done' : 'widget__day'}
                  aria-current={day === today ? 'date' : undefined}
                >
                  <span aria-hidden="true">{large ? Number(day.slice(8)) : weekdayLetter(day)}</span>
                  <span className="widget__dot" aria-hidden="true">
                    {trained.has(day) ? '✓' : large ? ' ' : day === today ? tWidgets('widgets.calendar.today') : '·'}
                  </span>
                  <span className="visually-hidden">
                    {tWidgets(
                      trained.has(day)
                        ? 'widgets.calendar.done'
                        : day > today
                          ? 'widgets.calendar.future'
                          : 'widgets.calendar.none',
                      { day: formatCivilDate(day, 'dayMonth') },
                    )}
                  </span>
                </li>
              ))}
            </ol>
            <p>
              <strong className="widget__metric">{thisWeek}</strong>{' '}
              {pluralText(tWidgets('widgets.calendar.week'), thisWeek)}
            </p>
            {ctx.nav.calendar ? link(ctx.nav.href(ctx.nav.calendar()), tWidgets('widgets.calendar.open')) : null}
          </>
        );
      }}
    </Loaded>
  );
}

/** F-096: the heaviest load of the three most recently trained exercises (`exerciseRecords`). */
export function PersonalRecords(): ReactElement | null {
  const ctx = useStrengthContext();
  if (!ctx) return null;
  return (
    <Loaded read={() => readRecordRows(ctx.data)}>
      {({ rows, exercises }) => {
        return rows.length === 0 ? (
          <EmptyState text={tWidgets('widgets.records.empty')} />
        ) : (
          <ul className="dashboard__available">
            {rows.map(({ id, best }) => (
              <li key={id}>
                {ctx.nav.exerciseHistory ? (
                  <a className="link" href={ctx.nav.href(ctx.nav.exerciseHistory(id))}>
                    {exerciseName(exercises, id)}
                  </a>
                ) : (
                  exerciseName(exercises, id)
                )}{' '}
                <strong>
                  {formatDecimal(best.loadValue)} {best.loadUnit}
                </strong>{' '}
                <span>{formatCivilDate(best.sessionDate, 'dayMonth')}</span>
              </li>
            ))}
          </ul>
        );
      }}
    </Loaded>
  );
}

function Progress({
  sessions,
  exercises,
  today,
}: {
  sessions: readonly WorkoutSession[];
  exercises: readonly Exercise[];
  today: CivilDate;
}): ReactElement {
  const trained = trainedExercises(sessions);
  const [picked, setPicked] = useState<Uuid | null>(null);
  const [weeks, setWeeks] = useState<number>(13);
  const id = picked ?? trained[0];
  if (!id) return <EmptyState text={tWidgets('widgets.sessions.empty')} />;
  const from = addDays(today, -7 * weeks);
  const progress = comparableProgress(sessions, id, from);
  const comparable = progress.points.map((p) => ({ ...p, value: Number(p.value) }));
  const { unit } = progress;
  const last = comparable[comparable.length - 1];
  const first = comparable[0];
  const chart: ChartPoint[] = comparable.map((p) => ({
    label: formatCivilDate(p.date, 'dayMonth'),
    date: p.date,
    value: p.value,
  }));
  return (
    <>
      <div className="widget__fields">
        <label className="widget__field">
          {tWidgets('widgets.progress.exercise')}
          <select value={id} onChange={(event) => setPicked(event.target.value as Uuid)}>
            {trained.map((value) => (
              <option key={value} value={value}>
                {exerciseName(exercises, value)}
              </option>
            ))}
          </select>
        </label>
        <label className="widget__field">
          {tWidgets('widgets.progress.period')}
          <select value={weeks} onChange={(event) => setWeeks(Number(event.target.value))}>
            {PERIODS.map((value) => (
              <option key={value} value={value}>
                {pluralText(tWidgets('widgets.progress.weeks', { count: String(value) }), value)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {last && first ? (
        <p>
          <strong className="widget__metric">
            {formatNumber(last.value)} {last.unit}
          </strong>{' '}
          <span className="widget__badge">
            {comparable.length > 1
              ? tWidgets('widgets.progress.change', {
                  change: `${last.value >= first.value ? '+' : '−'}${formatNumber(Math.abs(last.value - first.value))} ${last.unit}`,
                })
              : tWidgets('widgets.progress.one')}
          </span>
        </p>
      ) : null}
      <LineChart
        title={tWidgets('widgets.progress.chart')}
        xLabel={tWidgets('widgets.week.x')}
        yLabel={unit}
        points={chart}
        range={{
          from,
          to: today,
          fromLabel: formatCivilDate(from, 'dayMonth'),
          toLabel: formatCivilDate(today, 'dayMonth'),
        }}
        fractionDigits={1}
      />
    </>
  );
}

const formatNumber = (value: number) => new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 }).format(value);

/** F-097: the chosen exercise's estimated one-rep max over a period, with its change. */
export function ExerciseProgress(): ReactElement | null {
  const ctx = useStrengthContext();
  const { now, data } = useServices();
  const today = useToday(now, ctx?.zone ?? data.zone);
  if (!ctx) return null;
  return (
    <Loaded read={() => readSessionsWithExercises(ctx.data, progressReadFrom(today))}>
      {(value) => <Progress {...value} today={today} />}
    </Loaded>
  );
}

/** F-020: a link to the newest unread trainer note; nothing is drawn when there is none (`listUnreadNotes`). */
export function TrainerNote(): ReactElement | null {
  const { data } = useServices();
  const ctx = useStrengthContext();
  if (!ctx) return null;
  return (
    <Loaded read={() => data.coaching.listUnreadNotes()}>
      {(unread) => {
        const note = unread[0];
        return note ? (
          link(ctx.nav.href(ctx.nav.session(note.sessionId)), tWidgets('widgets.note.open'))
        ) : (
          <p className="widget__quiet">{tWidgets('widgets.note.none')}</p>
        );
      }}
    </Loaded>
  );
}
