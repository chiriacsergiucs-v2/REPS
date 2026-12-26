// The catalogue's client-home widgets on the phone (F-098, ADR-053; web: app/dashboard/widgets-catalogue.tsx): goals,
// water, fasting, add food, last session, workout calendar, personal records, exercise progress and the trainer-note
// link. The same reads and sections as the screens of each feature; each loads, empties and fails on its own
// (AC-F098-06). Texts are the web's keys.
import { coachingData } from '@reps/domain-coaching';
import { foodData, goalProgress, MACRO_KEYS, macroSummary, resolveGoal, formatEnergy } from '@reps/domain-food';
import {
  estimateForSet,
  exerciseRecords,
  strengthData,
  type Exercise,
  type WorkoutSession,
} from '@reps/domain-strength';
import { formatCivilDate, formatDecimal, pluralText } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import {
  ADD_FOOD,
  EXERCISE_PROGRESS,
  FASTING,
  GOALS_SUMMARY,
  LAST_SESSION,
  PERSONAL_RECORDS,
  TRAINER_NOTE,
  WATER_TODAY,
  WORKOUT_CALENDAR,
} from '@reps/shared/dashboard-specs-more';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { addDays } from '@reps/shared/time';
import type { Decimal } from '@reps/shared/decimal';
import { AppText, Button, Chip, List, ListRow, MacroBar, useTheme } from '@reps/ui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { FastingSection } from '../food/FastingSection.tsx';
import { WaterSection } from '../food/WaterSection.tsx';
import { useJournalContext } from '../journal-context.ts';
import { Series } from '../overview/HistoryScreen.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import type { NativeViews } from './Host.tsx';
import { Loaded, readId } from './Loaded.tsx';

/** F-093: the day's energy and the three macros against the person's own goal. */
function GoalsSummary() {
  const theme = useTheme();
  const { accountId, today } = useJournalContext();
  if (!accountId) return null;
  const query = { date: today, accountId };
  return (
    <Loaded
      id={readId(accountId, today)}
      read={async () => {
        const [goals, day, macros] = await Promise.all([
          foodData.getGoals(),
          foodData.getFoodDay(query),
          foodData.getDayMacros(query),
        ]);
        if (!goals.ok) return err(goals.error);
        if (!day.ok) return err(day.error);
        if (!macros.ok) return err(macros.error);
        return ok({ goals: goals.value, totals: day.value.totals, macros: macros.value });
      }}
    >
      {({ goals, totals, macros }) => {
        const goal = resolveGoal({ goals, date: today, setBy: 'client' });
        const progress = goal ? goalProgress({ goal, totals }) : null;
        const lines = macroSummary(macros);
        return (
          <View style={{ gap: theme.spacing.space2 }}>
            {goal ? (
              <AppText>
                {[
                  progress ? formatEnergy(progress.total) : tWidgets('widgets.goals.nothing'),
                  tWidgets('widgets.goals.of', { goal: formatDecimal(goal.energy.value), unit: goal.energy.unit }),
                ].join(' ')}
              </AppText>
            ) : (
              <AppText>{tWidgets('widgets.goals.unset')}</AppText>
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
            <Button variant="secondary" label={tWidgets('widgets.goals.open')} onPress={() => foodRoutes.goals()} />
          </View>
        );
      }}
    </Loaded>
  );
}

function WaterToday() {
  const { accountId, today } = useJournalContext();
  return accountId ? <WaterSection embedded date={today} accountId={accountId} onChanged={() => undefined} /> : null;
}

function Fasting() {
  const { accountId } = useJournalContext();
  return accountId ? <FastingSection embedded accountId={accountId} /> : null;
}

/** F-017: opens the add-food screen on today; nothing is written until the person saves there. */
function AddFood() {
  const { today } = useJournalContext();
  return (
    <Button variant="secondary" label={tWidgets('widgets.addFood.action')} onPress={() => foodRoutes.addLabel(today)} />
  );
}

const exerciseIds = (session: WorkoutSession): Uuid[] => [
  ...new Set([...session.sets].sort((a, b) => a.position - b.position).map((set) => set.exerciseId)),
];

const newestFirst = (sessions: readonly WorkoutSession[]) =>
  [...sessions].sort(
    (a, b) => b.sessionDate.localeCompare(a.sessionDate) || b.confirmedAt.localeCompare(a.confirmedAt),
  );

const nameOf = (exercises: readonly Exercise[], id: Uuid) => exercises.find((e) => e.id === id)?.name ?? '';

/** F-018: the newest confirmed session. */
function LastSession() {
  const theme = useTheme();
  const { accountId } = useJournalContext();
  return (
    <Loaded id={readId(accountId)} read={() => strengthData.listSessions(null, null, 1)}>
      {(sessions) => {
        const last = sessions[0];
        return last ? (
          <View style={{ gap: theme.spacing.space2 }}>
            <AppText>
              {[
                formatCivilDate(last.sessionDate, 'dayMonth'),
                tWidgets('widgets.last.summary', {
                  exercises: String(exerciseIds(last).length),
                  sets: String(last.sets.length),
                }),
              ].join(' ')}
            </AppText>
            <Button
              variant="secondary"
              label={tWidgets('widgets.last.open')}
              onPress={() => strengthRoutes.session(last.id)}
            />
          </View>
        ) : (
          <AppText>{tWidgets('widgets.sessions.empty')}</AppText>
        );
      }}
    </Loaded>
  );
}

const weekText = (count: number) => [String(count), pluralText(tWidgets('widgets.calendar.week'), count)].join(' ');

/** F-045: the trained days of the current week (M) or of the last five weeks (L), from Monday, as text. */
function WorkoutCalendar({ large }: { large: boolean }) {
  const theme = useTheme();
  const { accountId, today } = useJournalContext();
  const monday = addDays(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
  const from = large ? addDays(monday, -28) : monday;
  return (
    <Loaded id={readId(accountId, from)} read={() => strengthData.listSessions(from, addDays(monday, 6))}>
      {(sessions) => {
        const trained = [...new Set(sessions.map((s) => s.sessionDate))].sort();
        return (
          <View style={{ gap: theme.spacing.space2 }}>
            <AppText>{weekText(sessions.filter((s) => s.sessionDate >= monday).length)}</AppText>
            {trained.map((day) => (
              <AppText key={day}>
                {tWidgets('widgets.calendar.done', { day: formatCivilDate(day, 'dayMonth') })}
              </AppText>
            ))}
            <Button
              variant="secondary"
              label={tWidgets('widgets.calendar.open')}
              onPress={() => strengthRoutes.calendar()}
            />
          </View>
        );
      }}
    </Loaded>
  );
}

const readStrength = async (from: Parameters<typeof strengthData.listSessions>[0]) => {
  const [sessions, exercises] = await Promise.all([
    strengthData.listSessions(from, null),
    strengthData.listExercises(),
  ]);
  if (!sessions.ok) return err(sessions.error);
  if (!exercises.ok) return err(exercises.error);
  return ok({ sessions: sessions.value, exercises: exercises.value });
};

const RECORD_ROWS = 3;

/** F-096: the heaviest load of the three most recently trained exercises. */
function PersonalRecords() {
  const { accountId } = useJournalContext();
  return (
    <Loaded id={readId(accountId)} read={() => readStrength(null)}>
      {({ sessions, exercises }) => {
        const rows = [...new Set(newestFirst(sessions).flatMap(exerciseIds))]
          .flatMap((id) => {
            const best = exerciseRecords({ exerciseId: id, sessions }).heaviest;
            return best ? [{ id, best }] : [];
          })
          .slice(0, RECORD_ROWS);
        return rows.length === 0 ? (
          <AppText>{tWidgets('widgets.records.empty')}</AppText>
        ) : (
          <List plain>
            {rows.map(({ id, best }) => (
              <ListRow
                key={id}
                title={[nameOf(exercises, id), formatDecimal(best.loadValue), best.loadUnit].join(' ')}
                subtitle={formatCivilDate(best.sessionDate, 'dayMonth')}
                onPress={() => strengthRoutes.exerciseHistory(id)}
              />
            ))}
          </List>
        );
      }}
    </Loaded>
  );
}

const PERIODS = [4, 8, 13, 26, 52] as const;

function Progress({ sessions, exercises }: { sessions: readonly WorkoutSession[]; exercises: readonly Exercise[] }) {
  const theme = useTheme();
  const { today } = useJournalContext();
  const trained = [...new Set(newestFirst(sessions).flatMap(exerciseIds))];
  const [picked, setPicked] = useState<Uuid | null>(null);
  const [weeks, setWeeks] = useState<number>(13);
  const id = picked ?? trained[0];
  if (!id) return <AppText>{tWidgets('widgets.sessions.empty')}</AppText>;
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
      return best ? [{ date: s.sessionDate, value: best.value as Decimal, unit: best.unit }] : [];
    });
  const last = points[points.length - 1];
  // Only observations in the same unit are compared.
  const comparable = last ? points.filter((p) => p.unit === last.unit) : [];
  const unit: string = last?.unit ?? 'kg';
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
        {trained.map((value) => (
          <Chip key={value} text={nameOf(exercises, value)} selected={value === id} onPress={() => setPicked(value)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
        {PERIODS.map((value) => (
          <Chip
            key={value}
            text={tWidgets('widgets.progress.weeks', { count: String(value) })}
            selected={value === weeks}
            onPress={() => setWeeks(value)}
          />
        ))}
      </View>
      <Series
        title={tWidgets('widgets.progress.chart')}
        xLabel={tWidgets('widgets.week.x')}
        yLabel={unit}
        points={comparable.map((p) => ({
          label: formatCivilDate(p.date, 'dayMonth'),
          value: Number(p.value),
          text: formatDecimal(p.value, 1),
        }))}
      />
    </View>
  );
}

/** F-097: the chosen exercise's estimated one-rep max over a period, bounded by the longest period offered. */
function ExerciseProgress() {
  const { accountId, today } = useJournalContext();
  const from = addDays(today, -7 * Math.max(...PERIODS));
  return (
    <Loaded id={readId(accountId, from)} read={() => readStrength(from)}>
      {(value) => <Progress {...value} />}
    </Loaded>
  );
}

/** F-020: a link to the newest unread trainer note. */
function TrainerNote() {
  const { accountId } = useJournalContext();
  return (
    <Loaded id={readId(accountId)} read={() => coachingData.listUnreadNotes()}>
      {(unread) => {
        const note = unread[0];
        return note ? (
          <Button
            variant="secondary"
            label={tWidgets('widgets.note.open')}
            onPress={() => strengthRoutes.session(note.sessionId)}
          />
        ) : (
          <AppText color="muted">{tWidgets('widgets.note.none')}</AppText>
        );
      }}
    </Loaded>
  );
}

export const CATALOGUE_HOME_VIEWS: NativeViews = {
  [GOALS_SUMMARY.type]: { title: () => tWidgets('widgets.goals.title'), render: () => <GoalsSummary /> },
  [WATER_TODAY.type]: { title: () => tWidgets('widgets.water.title'), render: () => <WaterToday /> },
  [FASTING.type]: { title: () => tWidgets('widgets.fasting.title'), render: () => <Fasting /> },
  [ADD_FOOD.type]: { title: () => tWidgets('widgets.addFood.title'), render: () => <AddFood /> },
  [LAST_SESSION.type]: { title: () => tWidgets('widgets.last.title'), render: () => <LastSession /> },
  [WORKOUT_CALENDAR.type]: {
    title: () => tWidgets('widgets.calendar.title'),
    render: (placement) => <WorkoutCalendar large={placement.size === 'L'} />,
  },
  [PERSONAL_RECORDS.type]: { title: () => tWidgets('widgets.records.title'), render: () => <PersonalRecords /> },
  [EXERCISE_PROGRESS.type]: { title: () => tWidgets('widgets.progress.title'), render: () => <ExerciseProgress /> },
  [TRAINER_NOTE.type]: { title: () => tWidgets('widgets.note.title'), render: () => <TrainerNote /> },
};
