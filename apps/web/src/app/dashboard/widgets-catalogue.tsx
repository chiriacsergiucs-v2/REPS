// The catalogue's client-home widgets that had no type yet (F-098, ADR-053): goals, water, fasting, add food, last
// session, workout calendar, personal records, exercise progress and the trainer-note link. Each uses only an existing
// read or section of its feature and loads, empties and fails on its own (AC-F098-06). Water and fasting are the food
// day's own sections, so a command, its refusal and its typed value behave as on SCR-011. Loaded with
// `client-home-more.tsx`. Texts: `ro-widgets.ts`.
import { useState, type ReactElement, type ReactNode } from 'react';
import { formatCivilDate, formatDecimal, LOCALE, pluralText } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { addDays, civilDateAt, deviceZone, type CivilDate } from '@reps/shared/time';
import {
  EnergyGoal,
  FastingSection,
  formatEnergy,
  goalProgress,
  MACRO_KEYS,
  macroSummary,
  resolveGoal,
  WaterSection,
} from '../../domains/food/index.ts';
import { estimateForSet, exerciseRecords, type Exercise, type WorkoutSession } from '../../domains/strength/index.ts';
import { EmptyState, LineChart, MacroBar, type ChartPoint } from '../../ui-kit/index.ts';
import { useFoodContext } from '../context-food.ts';
import { useStrengthContext } from '../context-strength.ts';
import { useServices } from '../services.tsx';
import { Loaded } from './loaded.tsx';

const link = (to: string, label: string, primary = false): ReactNode => (
  <a className={primary ? 'btn btn--primary' : 'btn btn--secondary'} href={to}>
    <span className="btn__label">{label}</span>
  </a>
);

/** F-093: the day's energy ring and the three macros against the person's own goal (BR-025 keeps a trainer's apart). */
export function GoalsSummary(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  const query = { date: ctx.today, accountId: ctx.accountId };
  return (
    <Loaded
      read={async () => {
        const [goals, day, macros] = await Promise.all([
          ctx.data.getGoals(),
          ctx.data.getFoodDay(query),
          ctx.data.getDayMacros(query),
        ]);
        if (!goals.ok) return err(goals.error);
        if (!day.ok) return err(day.error);
        if (!macros.ok) return err(macros.error);
        return ok({ goals: goals.value, totals: day.value.totals, macros: macros.value });
      }}
    >
      {({ goals, totals, macros }) => {
        const goal = resolveGoal({ goals, date: ctx.today, setBy: 'client' });
        const progress = goal ? goalProgress({ goal, totals }) : null;
        const lines = macroSummary(macros);
        return (
          <>
            {goal ? (
              <EnergyGoal
                fraction={progress ? Number(progress.total) / Number(progress.goal) : null}
                figure={progress ? formatEnergy(progress.total) : tWidgets('widgets.goals.nothing')}
                caption={tWidgets('widgets.goals.of', {
                  goal: formatDecimal(goal.energy.value),
                  unit: goal.energy.unit,
                })}
              />
            ) : (
              <EmptyState text={tWidgets('widgets.goals.unset')} />
            )}
            {MACRO_KEYS.map((macro) => {
              const total = lines.find((line) => line.macro === macro)?.total ?? null;
              const target = macro === 'protein' ? goal?.proteinG : macro === 'fat' ? goal?.fatG : goal?.carbohydrateG;
              const eaten = total === null ? tWidgets('widgets.goals.unknown') : `${formatDecimal(total)} g`;
              return (
                <MacroBar
                  key={macro}
                  label={tWidgets(`widgets.macro.${macro}`)}
                  valueText={target ? `${eaten} / ${formatDecimal(target)} g` : eaten}
                  fraction={target && total !== null ? Number(total) / Number(target) : 0}
                />
              );
            })}
            {link(ctx.nav.href(ctx.nav.goals()), tWidgets('widgets.goals.open'))}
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
  return <>{link(ctx.nav.href(ctx.nav.add({ date: ctx.today })), tWidgets('widgets.addFood.action'), true)}</>;
}

/** The exercises of a session in the order of their first set. */
const exerciseIds = (session: WorkoutSession): Uuid[] => [
  ...new Set([...session.sets].sort((a, b) => a.position - b.position).map((set) => set.exerciseId)),
];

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
              {tWidgets('widgets.last.summary', {
                exercises: String(exerciseIds(last).length),
                sets: String(last.sets.length),
              })}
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

const weekday = (date: CivilDate): number => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

/** F-045: the trained days of the current week (M) or of the last five weeks (L), from Monday; text, not colour only. */
export function WorkoutCalendar({ large }: { large: boolean }): ReactElement | null {
  const ctx = useStrengthContext();
  const { now, data } = useServices();
  const today = useStrengthToday(ctx?.zone ?? data.zone, now);
  if (!ctx) return null;
  const monday = addDays(today, -weekday(today));
  const from = large ? addDays(monday, -28) : monday;
  const days = Array.from({ length: large ? 35 : 7 }, (_, i) => addDays(from, i));
  return (
    <Loaded key={String(large)} read={() => ctx.data.listSessions(from, addDays(monday, 6))}>
      {(sessions) => {
        const trained = new Set(sessions.map((s) => s.sessionDate));
        const thisWeek = sessions.filter((s) => s.sessionDate >= monday).length;
        return (
          <>
            <p>
              <strong className="widget__metric">{thisWeek}</strong>{' '}
              {pluralText(tWidgets('widgets.calendar.week'), thisWeek)}
            </p>
            <ol className="widget__calendar">
              {days.map((day) => (
                <li
                  key={day}
                  className={trained.has(day) ? 'widget__day widget__day--done' : 'widget__day'}
                  aria-current={day === today ? 'date' : undefined}
                >
                  <span aria-hidden="true">{Number(day.slice(8))}</span>
                  <span aria-hidden="true">{trained.has(day) ? '✓' : ' '}</span>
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
            {ctx.nav.calendar ? link(ctx.nav.href(ctx.nav.calendar()), tWidgets('widgets.calendar.open')) : null}
          </>
        );
      }}
    </Loaded>
  );
}

function useStrengthToday(
  zone: Parameters<typeof civilDateAt>[1] | undefined,
  now: () => Parameters<typeof civilDateAt>[0],
) {
  const [today] = useState(() => civilDateAt(now(), zone ?? deviceZone()));
  return today;
}

/** The sessions read once, with the exercise names. */
function useStrengthData() {
  const ctx = useStrengthContext();
  return ctx
    ? {
        ctx,
        read: async (from: CivilDate | null = null) => {
          const [sessions, exercises] = await Promise.all([
            ctx.data.listSessions(from, null),
            ctx.data.listExercises(),
          ]);
          if (!sessions.ok) return err(sessions.error);
          if (!exercises.ok) return err(exercises.error);
          return ok({ sessions: sessions.value, exercises: exercises.value });
        },
      }
    : null;
}

const newestFirst = (sessions: readonly WorkoutSession[]) =>
  [...sessions].sort(
    (a, b) => b.sessionDate.localeCompare(a.sessionDate) || b.confirmedAt.localeCompare(a.confirmedAt),
  );

const nameOf = (exercises: readonly Exercise[], id: Uuid) => exercises.find((e) => e.id === id)?.name ?? '';

const RECORD_ROWS = 3;

/** F-096: the heaviest load of the three most recently trained exercises (`exerciseRecords`). */
export function PersonalRecords(): ReactElement | null {
  const source = useStrengthData();
  if (!source) return null;
  const { ctx } = source;
  return (
    <Loaded read={() => source.read()}>
      {({ sessions, exercises }) => {
        const rows = [...new Set(newestFirst(sessions).flatMap(exerciseIds))]
          .flatMap((id) => {
            const best = exerciseRecords({ exerciseId: id, sessions }).heaviest;
            return best ? [{ id, best }] : [];
          })
          .slice(0, RECORD_ROWS);
        return rows.length === 0 ? (
          <EmptyState text={tWidgets('widgets.records.empty')} />
        ) : (
          <ul className="dashboard__available">
            {rows.map(({ id, best }) => (
              <li key={id}>
                {ctx.nav.exerciseHistory ? (
                  <a className="link" href={ctx.nav.href(ctx.nav.exerciseHistory(id))}>
                    {nameOf(exercises, id)}
                  </a>
                ) : (
                  nameOf(exercises, id)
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

const PERIODS = [4, 8, 13, 26, 52] as const;

function Progress({
  sessions,
  exercises,
  today,
}: {
  sessions: readonly WorkoutSession[];
  exercises: readonly Exercise[];
  today: CivilDate;
}): ReactElement {
  const trained = [...new Set(newestFirst(sessions).flatMap(exerciseIds))];
  const [picked, setPicked] = useState<Uuid | null>(null);
  const [weeks, setWeeks] = useState<number>(13);
  const id = picked ?? trained[0];
  if (!id) return <EmptyState text={tWidgets('widgets.sessions.empty')} />;
  const from = addDays(today, -7 * weeks);
  // One point per session: its best estimated one-rep max. A session without an estimate is a gap, not a zero.
  const points = newestFirst(sessions)
    .reverse()
    .filter((s) => s.sessionDate >= from)
    .flatMap((s) => {
      const best = s.sets
        .filter((set) => set.exerciseId === id)
        .flatMap((set) => {
          const estimate = estimateForSet(set);
          return estimate ? [estimate] : [];
        })
        .sort((a, b) => Number(b.value) - Number(a.value))[0];
      return best ? [{ date: s.sessionDate, value: Number(best.value), unit: best.unit }] : [];
    });
  const last = points[points.length - 1];
  // Only observations in the same unit are compared.
  const comparable = last ? points.filter((p) => p.unit === last.unit) : [];
  const first = comparable[0];
  // A unit symbol is data, not text.
  const unit: string = last?.unit ?? 'kg';
  const chart: ChartPoint[] = comparable.map((p) => ({
    label: formatCivilDate(p.date, 'dayMonth'),
    date: p.date,
    value: p.value,
  }));
  return (
    <>
      <label className="widget__field">
        {tWidgets('widgets.progress.exercise')}
        <select value={id} onChange={(event) => setPicked(event.target.value as Uuid)}>
          {trained.map((value) => (
            <option key={value} value={value}>
              {nameOf(exercises, value)}
            </option>
          ))}
        </select>
      </label>
      <label className="widget__field">
        {tWidgets('widgets.progress.period')}
        <select value={weeks} onChange={(event) => setWeeks(Number(event.target.value))}>
          {PERIODS.map((value) => (
            <option key={value} value={value}>
              {tWidgets('widgets.progress.weeks', { count: String(value) })}
            </option>
          ))}
        </select>
      </label>
      {last && first ? (
        <p>
          <strong className="widget__metric">
            {formatNumber(last.value)} {last.unit}
          </strong>{' '}
          {comparable.length > 1
            ? tWidgets('widgets.progress.change', {
                change: `${last.value >= first.value ? '+' : '−'}${formatNumber(Math.abs(last.value - first.value))} ${last.unit}`,
              })
            : tWidgets('widgets.progress.one')}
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
  const source = useStrengthData();
  const { now, data } = useServices();
  const today = useStrengthToday(source?.ctx.zone ?? data.zone, now);
  if (!source) return null;
  // Bounded by the longest period offered.
  const from = addDays(today, -7 * Math.max(...PERIODS));
  return <Loaded read={() => source.read(from)}>{(value) => <Progress {...value} today={today} />}</Loaded>;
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
          link(ctx.nav.href(ctx.nav.session(note.sessionId)), tWidgets('widgets.note.open'), true)
        ) : (
          <p className="widget__quiet">{tWidgets('widgets.note.none')}</p>
        );
      }}
    </Loaded>
  );
}
