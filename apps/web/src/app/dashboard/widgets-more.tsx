// The content of the additional client-home widgets (F-098, ADR-033, Task 763; spec 5.5 "added"). Each uses only the
// existing read or command the spec names for it, and loads, empties and fails on its own with a retry (AC-F098-06).
// Composed in `src/app`, the only place that joins domains (UI-D02). Loaded as one chunk with `client-home-more.tsx`,
// so the start bundle does not carry it (D-481). Texts: `ro-widgets.ts`.
import { energySeries } from '@reps/app-core/dashboard-food';
import { energyLeft } from '@reps/app-core/food-energy-left';
import {
  readExerciseEstimate,
  readRecentNotes,
  readReminderRows,
  trainedExercises,
} from '@reps/app-core/dashboard-strength';
import { useState, type ReactElement } from 'react';
import { formatCivilDate, formatDecimal, t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import type { Uuid } from '@reps/shared/ids';
import { addDays } from '@reps/shared/time';
import { foodSeriesReads, type FoodEntry, type SeriesDay } from '@reps/domain-food';
import { RepeatEntryDialog, TargetProgress } from '../../domains/food/widgets.ts';
import { EPLEY_MODEL, type Equipment, type Exercise } from '@reps/domain-strength';
import { PlatesDialog } from '../../domains/strength/widgets.ts';
import {
  Button,
  EmptyState,
  IconListRow,
  LineChart,
  ListRow,
  readFailureText,
  type ChartPoint,
  ReadError,
  useToast,
} from '../../ui-kit/index.ts';
import { useFoodContext } from '../context-food.ts';
import { useStrengthContext } from '../context-strength.ts';
import { useServices } from '../services.tsx';
import { Loaded } from './loaded.tsx';

const linkRow = (to: string, label: string) => (
  <ul className="list">
    <li>
      <ListRow to={to} title={label} />
    </li>
  </ul>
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
            {linkRow(ctx.nav.href(ctx.nav.goals()), tWidgets('widgets.nutrients.set'))}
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
    <Loaded key={ctx.today} read={() => foodSeriesReads.getDailySeries(addDays(ctx.today, -6), ctx.today)}>
      {(days: SeriesDay[]) => {
        const series = energySeries(days);
        if (series.length === 0) return <EmptyState text={tWidgets('widgets.week.empty')} />;
        return (
          <>
            {series.map(({ unit, points }) => {
              const drawn: ChartPoint[] = points.map(({ total, ...point }) => ({ ...point, value: Number(total) }));
              return (
                <LineChart
                  key={unit}
                  title={tWidgets('widgets.week.title')}
                  xLabel={tWidgets('widgets.week.x')}
                  yLabel={tWidgets('widgets.week.y', { unit: t(`food.unit.${unit}`) })}
                  points={drawn}
                  range={{
                    from: addDays(ctx.today, -6),
                    to: ctx.today,
                    fromLabel: formatCivilDate(addDays(ctx.today, -6), 'dayMonth'),
                    toLabel: formatCivilDate(ctx.today, 'dayMonth'),
                  }}
                />
              );
            })}
          </>
        );
      }}
    </Loaded>
  );
}

function RepeatLast({
  entry,
  ctx,
  reload,
}: {
  entry: FoodEntry;
  ctx: NonNullable<ReturnType<typeof useFoodContext>>;
  reload: () => void;
}) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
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
        onRepeated={(created) => {
          setOpen(false);
          // The copies go to other days, so today's widget looks unchanged: say what was saved.
          const text =
            created.length === 1
              ? t('food.repeat.savedOne')
              : t('food.repeat.savedMany', { n: String(created.length) });
          toast.show({ text, tone: 'ok' });
          reload();
        }}
      />
    </>
  );
}

/** F-032: the newest entry of today with "Repetă" (`repeatFoodEntry` through the dialog's own command). */
export function RepeatRecent(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <Loaded key={ctx.today} read={() => ctx.data.getFoodDay({ date: ctx.today, accountId: ctx.accountId })}>
      {(day, reload) => {
        const entry = day.entries[day.entries.length - 1];
        return entry ? (
          <RepeatLast entry={entry} ctx={ctx} reload={reload} />
        ) : (
          <EmptyState text={tWidgets('widgets.repeat.empty')} />
        );
      }}
    </Loaded>
  );
}

/** F-033: opens the direct energy form on today. */
export function QuickEnergy(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return linkRow(ctx.nav.href(ctx.nav.energy(ctx.today)), tWidgets('widgets.energy.action'));
}

/** Progress Hub's food row: today's energy against the own goal, and the way to the day. */
export function FoodRow(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <Loaded
      key={ctx.today}
      read={async () => {
        const [day, goals] = await Promise.all([
          ctx.data.getFoodDay({ date: ctx.today, accountId: ctx.accountId }),
          ctx.data.getGoals(),
        ]);
        if (!day.ok) return day;
        if (!goals.ok) return goals;
        return {
          ok: true as const,
          value: energyLeft({ goals: goals.value, date: ctx.today, totals: day.value.totals }),
        };
      }}
    >
      {(left) => (
        <ul className="list">
          <li>
            <IconListRow
              icon="utensils"
              iconTone="fresh"
              to={ctx.nav.href(ctx.nav.day(ctx.today))}
              label={t('journal.seeDay')}
              {...(left
                ? {
                    detail: t('food.hero.of', {
                      logged: left.logged,
                      goal: left.goal,
                      unit: t(`food.unit.${left.unit}`),
                    }),
                  }
                : {})}
            />
          </li>
        </ul>
      )}
    </Loaded>
  );
}

/** For a fixed layout (ADR-053), which has no choice of its own: the two first exercises of the newest session. */
export function LatestOneRM(): ReactElement | null {
  const ctx = useStrengthContext();
  if (!ctx) return null;
  return (
    <Loaded read={() => ctx.data.listSessions(null, null, 1)}>
      {(sessions) => {
        const latest = trainedExercises(sessions).slice(0, 2);
        return latest.length > 0 ? (
          <div className="today__tiles progres__records">
            {latest.map((id) => (
              <Estimated1RM key={id} exerciseId={id} />
            ))}
          </div>
        ) : (
          <EmptyState text={tWidgets('widgets.oneRm.unset')} />
        );
      }}
    </Loaded>
  );
}

/** F-055: the best estimated one-rep max of the chosen exercise; the config holds only its id. */
export function Estimated1RM({ exerciseId }: { exerciseId: string | undefined }): ReactElement | null {
  const ctx = useStrengthContext();
  if (!ctx) return null;
  if (!exerciseId) return <EmptyState text={tWidgets('widgets.oneRm.unset')} />;
  const id = exerciseId as Uuid;
  return (
    <Loaded key={id} read={() => readExerciseEstimate(ctx.data, id)}>
      {({ name, best }) => {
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
  const [failed, setFailed] = useState<{ readonly kind: string } | null>(null);
  if (!ctx) return null;
  const show = async () => {
    const found = await ctx.data.equipment();
    // Without the saved equipment the form would open empty and save over it as a first one (revision 0).
    if (!found.ok) return setFailed(found.error);
    setFailed(null);
    setEquipment(found.value);
    setOpen(true);
  };
  if (failed) {
    return <ReadError text={readFailureText(failed)} onRetry={() => void show()} />;
  }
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
    <Loaded read={() => readReminderRows(ctx.data)}>
      {(rows) =>
        rows.length === 0 ? (
          <EmptyState text={tWidgets('widgets.reminders.empty')} />
        ) : (
          <ul className="dashboard__available">
            {rows.map((r) => (
              <li key={r.exerciseId}>
                <strong>{r.name}</strong> {r.body}
              </li>
            ))}
          </ul>
        )
      }
    </Loaded>
  );
}

/** F-022: the newest note of each of up to 3 sessions with unread trainer notes (`listUnreadNotes`, `listSessionNotes`). */
export function RecentTrainerNotes(): ReactElement | null {
  const { data } = useServices();
  const ctx = useStrengthContext();
  if (!ctx) return null;
  return (
    <Loaded read={() => readRecentNotes(data.coaching)}>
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
                {linkRow(ctx.nav.href(ctx.nav.session(sessionId)), tWidgets('widgets.notes.open'))}
              </li>
            ))}
          </ul>
        )
      }
    </Loaded>
  );
}
