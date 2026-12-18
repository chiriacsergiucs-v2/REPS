// The content of the additional client-home widgets (F-098, ADR-033, Task 763; spec 5.5 "added"). Each uses only the
// existing read or command the spec names for it, and loads, empties and fails on its own with a retry (AC-F098-06).
// Composed in `src/app`, the only place that joins domains (UI-D02). Loaded as one chunk with `client-home-more.tsx`,
// so the start bundle does not carry it (D-481). Texts: `ro-widgets.ts`.
import { useCallback, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { formatCivilDate, formatDecimal, t } from '@reps/i18n';
import { tWidgets } from '../../../../../packages/i18n/src/ro-widgets.ts';
import { err, ok, type Result } from '@reps/shared/result';
import type { Uuid } from '@reps/shared/ids';
import { addDays } from '@reps/shared/time';
import {
  foodSeriesReads,
  RepeatEntryDialog,
  TargetProgress,
  type FoodEntry,
  type SeriesDay,
} from '../../domains/food/index.ts';
import {
  EPLEY_MODEL,
  exerciseRecords,
  PlatesDialog,
  type Equipment,
  type Exercise,
} from '../../domains/strength/index.ts';
import { Button, EmptyState, LineChart, LoadingState, type ChartPoint } from '../../ui-kit/index.ts';
import { useFoodContext } from '../context-food.ts';
import { useStrengthContext } from '../context-strength.ts';
import { useServices } from '../services.tsx';

type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: T };

/** One read of a widget: loading, then the value or an error with "Încearcă din nou" (the others stay usable). */
function Loaded<T>({
  read,
  children,
}: {
  read: () => Promise<Result<T, unknown>>;
  children: (value: T, reload: () => void) => ReactNode;
}): ReactElement {
  const [state, setState] = useState<Load<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void read().then((result) => {
      if (live) setState(result.ok ? { status: 'ready', value: result.value } : { status: 'error' });
    });
    return () => {
      live = false;
    };
    // The read closes over the services of this mount; a new attempt is the only reason to read again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  if (state.status === 'loading') return <LoadingState rows={2} />;
  if (state.status === 'error') {
    return (
      <div>
        <p role="alert">{t('error.generic')}</p>
        <Button variant="secondary" onPress={reload}>
          {t('action.retry')}
        </Button>
      </div>
    );
  }
  return <>{children(state.value, reload)}</>;
}

const linkButton = (to: string, label: string) => (
  <a className="btn btn--secondary" href={to}>
    <span className="btn__label">{label}</span>
  </a>
);

/** F-094 and F-095: the day's amounts against the targets (`getNutrientTargets`, then SCR-011's own progress lines). */
export function NutrientsVsTargets(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <Loaded read={() => ctx.data.getNutrientTargets({ accountId: ctx.accountId })}>
      {(targets) =>
        targets.length === 0 ? (
          <>
            <EmptyState text={tWidgets('widgets.nutrients.empty')} />
            {linkButton(ctx.nav.href(ctx.nav.goals()), tWidgets('widgets.nutrients.set'))}
          </>
        ) : (
          <TargetProgress {...ctx} date={ctx.today} reloadKey={0} />
        )
      }
    </Loaded>
  );
}

/** F-017: the last 7 days of logged energy (`getDailySeries`, the series read), drawn with its text table. */
export function WeekCalories(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <Loaded read={() => foodSeriesReads.getDailySeries(addDays(ctx.today, -6), ctx.today)}>
      {(days: SeriesDay[]) => {
        const units = (['kcal', 'kJ'] as const).filter((unit) =>
          days.some((d) => d.totals.lines.some((l) => l.unit === unit)),
        );
        if (units.length === 0) return <EmptyState text={tWidgets('widgets.week.empty')} />;
        return (
          <>
            {units.map((unit) => {
              const points: ChartPoint[] = days.flatMap((d) => {
                const line = d.totals.lines.find((l) => l.unit === unit);
                return line
                  ? [{ label: formatCivilDate(d.totals.journalDate, 'dayMonth'), value: Number(line.totalUnrounded) }]
                  : [];
              });
              return (
                <LineChart
                  key={unit}
                  title={tWidgets('widgets.week.title')}
                  xLabel={tWidgets('widgets.week.x')}
                  yLabel={tWidgets('widgets.week.y', { unit: t(`food.unit.${unit}`) })}
                  points={points}
                />
              );
            })}
          </>
        );
      }}
    </Loaded>
  );
}

function RepeatLast({ entry, ctx }: { entry: FoodEntry; ctx: NonNullable<ReturnType<typeof useFoodContext>> }) {
  const [open, setOpen] = useState(false);
  const food = entry.foodName ?? tWidgets('widgets.repeat.unnamed');
  return (
    <>
      <Button variant="secondary" onPress={() => setOpen(true)}>
        {tWidgets('widgets.repeat.action', { food })}
      </Button>
      <RepeatEntryDialog
        {...ctx}
        open={open}
        entry={entry}
        onClose={() => setOpen(false)}
        onRepeated={() => setOpen(false)}
      />
    </>
  );
}

/** F-032: the newest entry of today with "Repetă" (`repeatFoodEntry` through the dialog's own command). */
export function RepeatRecent(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <Loaded read={() => ctx.data.getFoodDay({ date: ctx.today, accountId: ctx.accountId })}>
      {(day) => {
        const entry = day.entries[day.entries.length - 1];
        return entry ? <RepeatLast entry={entry} ctx={ctx} /> : <EmptyState text={tWidgets('widgets.repeat.empty')} />;
      }}
    </Loaded>
  );
}

/** F-033: opens the direct energy form on today. */
export function QuickEnergy(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return linkButton(ctx.nav.href(ctx.nav.energy(ctx.today)), tWidgets('widgets.energy.action'));
}

/** F-055: the best estimated one-rep max of the chosen exercise; the config holds only its id. */
export function Estimated1RM({ exerciseId }: { exerciseId: string | undefined }): ReactElement | null {
  const ctx = useStrengthContext();
  if (!ctx) return null;
  if (!exerciseId) return <EmptyState text={tWidgets('widgets.oneRm.unset')} />;
  const id = exerciseId as Uuid;
  return (
    <Loaded
      key={id}
      read={async () => {
        const [sessions, exercises] = await Promise.all([ctx.data.listSessions(null, null), ctx.data.listExercises()]);
        if (!sessions.ok || !exercises.ok) return err('read');
        return ok({ sessions: sessions.value, exercises: exercises.value });
      }}
    >
      {({ sessions, exercises }) => {
        const best = exerciseRecords({ exerciseId: id, sessions }).bestEstimate;
        const name = exercises.find((e) => e.id === id)?.name ?? '';
        const amount = best ? `${formatDecimal(best.estimate.value)} ${best.estimate.unit}` : '';
        return best ? (
          <p>
            {name} <strong>{amount}</strong>{' '}
            <span>
              {t('exerciseHistory.estimate', { model: EPLEY_MODEL.name, version: `v${best.estimate.version}` })}
            </span>
          </p>
        ) : (
          <EmptyState text={tWidgets('widgets.oneRm.none')} />
        );
      }}
    </Loaded>
  );
}

/** The exercise chooser of Estimated 1RM's "Configurează": picks one exercise, which becomes the whole config. */
export function ExerciseChooser({ onPick }: { onPick: (exerciseId: string) => void }): ReactElement | null {
  const ctx = useStrengthContext();
  if (!ctx) return null;
  return (
    <Loaded read={() => ctx.data.listExercises()}>
      {(exercises: Exercise[]) =>
        exercises.length === 0 ? (
          <EmptyState text={tWidgets('widgets.oneRm.noExercises')} />
        ) : (
          <ul className="dashboard__available">
            {exercises.map((exercise) => (
              <li key={exercise.id}>
                <Button variant="secondary" onPress={() => onPick(exercise.id)}>
                  {exercise.name}
                </Button>
              </li>
            ))}
          </ul>
        )
      }
    </Loaded>
  );
}

/** F-051: opens the plate breakdown with the account's saved equipment (`equipment`). */
export function PlateShortcut(): ReactElement | null {
  const ctx = useStrengthContext();
  const [open, setOpen] = useState(false);
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  if (!ctx) return null;
  const show = async () => {
    const found = await ctx.data.equipment();
    if (found.ok) setEquipment(found.value);
    setOpen(true);
  };
  return (
    <>
      <Button variant="secondary" onPress={() => void show()}>
        {tWidgets('widgets.plates.action')}
      </Button>
      {open ? (
        <PlatesDialog
          ctx={ctx}
          open
          equipment={equipment}
          initialTarget={{ value: '', unit: null }}
          onSaved={setEquipment}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

/** F-056: the account's own exercise reminders (`reminders`, owner only), with the exercise names. */
export function ExerciseReminders(): ReactElement | null {
  const ctx = useStrengthContext();
  if (!ctx) return null;
  return (
    <Loaded
      read={async () => {
        const [reminders, exercises] = await Promise.all([ctx.data.reminders(), ctx.data.listExercises()]);
        if (!reminders.ok || !exercises.ok) return err('read');
        return ok({ reminders: reminders.value, exercises: exercises.value });
      }}
    >
      {({ reminders, exercises }) => {
        const live = reminders.filter((r) => r.deletedAt === null);
        return live.length === 0 ? (
          <EmptyState text={tWidgets('widgets.reminders.empty')} />
        ) : (
          <ul className="dashboard__available">
            {live.map((r) => (
              <li key={r.exerciseId}>
                <strong>{exercises.find((e) => e.id === r.exerciseId)?.name ?? ''}</strong> {r.body}
              </li>
            ))}
          </ul>
        );
      }}
    </Loaded>
  );
}

const NOTE_SESSIONS = 3;

/** F-022: the newest note of each of up to 3 sessions with unread trainer notes (`listUnreadNotes`, `listSessionNotes`). */
export function RecentTrainerNotes(): ReactElement | null {
  const { data } = useServices();
  const ctx = useStrengthContext();
  if (!ctx) return null;
  return (
    <Loaded
      read={async () => {
        const unread = await data.coaching.listUnreadNotes();
        if (!unread.ok) return err('read');
        const rows = await Promise.all(
          unread.value.slice(0, NOTE_SESSIONS).map(async ({ sessionId }) => {
            const notes = await data.coaching.listSessionNotes({ sessionId });
            return notes.ok ? [{ sessionId, note: notes.value[notes.value.length - 1] }] : [];
          }),
        );
        return ok(rows.flat());
      }}
    >
      {(rows) =>
        rows.length === 0 ? (
          <EmptyState text={tWidgets('widgets.notes.empty')} />
        ) : (
          <ul className="dashboard__available">
            {rows.map(({ sessionId, note }) => (
              <li key={sessionId}>
                {note ? (
                  <p>
                    {tWidgets('widgets.notes.item', { author: note.authorName ?? note.authorEmail, body: note.body })}
                  </p>
                ) : null}
                {linkButton(ctx.nav.href(ctx.nav.session(sessionId)), tWidgets('widgets.notes.open'))}
              </li>
            ))}
          </ul>
        )
      }
    </Loaded>
  );
}
