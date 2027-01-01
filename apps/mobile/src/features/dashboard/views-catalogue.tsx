// The catalogue's client-home widgets on the phone (F-098, ADR-053; web: app/dashboard/widgets-catalogue.tsx): goals,
// water, fasting, add food, last session, workout calendar, personal records, exercise progress and the trainer-note
// link. The same reads and sections as the screens of each feature; each loads, empties and fails on its own
// (AC-F098-06). Texts are the web's keys.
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
import { coachingData } from '@reps/domain-coaching';
import { foodData } from '@reps/domain-food';
import { strengthData, type Exercise, type WorkoutSession } from '@reps/domain-strength';
import { formatCivilDate, formatDecimal, LOCALE, pluralText } from '@reps/i18n';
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
import { addDays } from '@reps/shared/time';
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
    <Loaded id={readId(accountId, today)} read={() => readGoalsSummary(foodData, query)}>
      {(read) => {
        const { energy, macros } = goalsSummaryView(read, today);
        return (
          <View style={{ gap: theme.spacing.space2 }}>
            <AppText>{energy ? [energy.figure, energy.caption].join(' ') : tWidgets('widgets.goals.unset')}</AppText>
            {macros.map(({ macro, ...bar }) => (
              <MacroBar key={macro} {...bar} />
            ))}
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
            <AppText>{[formatCivilDate(last.sessionDate, 'dayMonth'), sessionSummaryText(last)].join(' ')}</AppText>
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
  const { monday, from, to } = calendarRange(today, large);
  return (
    <Loaded id={readId(accountId, from)} read={() => strengthData.listSessions(from, to)}>
      {(sessions) => {
        const trained = [...new Set(sessions.map((s) => s.sessionDate))].sort();
        const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
        return (
          <View style={{ gap: theme.spacing.space2 }}>
            <AppText>{weekText(sessions.filter((s) => s.sessionDate >= monday).length)}</AppText>
            {large ? (
              trained.map((day) => (
                <AppText key={day}>
                  {tWidgets('widgets.calendar.done', { day: formatCivilDate(day, 'dayMonth') })}
                </AppText>
              ))
            ) : (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                {week.map((day) => {
                  const done = trained.includes(day);
                  return (
                    <View
                      key={day}
                      accessible
                      accessibilityLabel={tWidgets(
                        done
                          ? 'widgets.calendar.done'
                          : day > today
                            ? 'widgets.calendar.future'
                            : 'widgets.calendar.none',
                        { day: formatCivilDate(day, 'dayMonth') },
                      )}
                      style={{ alignItems: 'center', gap: theme.spacing.space1 }}
                    >
                      <AppText variant="caption" color="muted">
                        {new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'narrow' }).format(
                          new Date(`${day}T00:00:00Z`),
                        )}
                      </AppText>
                      <AppText variant="caption" color={done || day === today ? 'brand' : 'muted'} weight="700">
                        {done ? '✓' : day === today ? tWidgets('widgets.calendar.today') : '·'}
                      </AppText>
                    </View>
                  );
                })}
              </View>
            )}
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

/** F-096: the heaviest load of the three most recently trained exercises. */
function PersonalRecords() {
  const { accountId } = useJournalContext();
  return (
    <Loaded id={readId(accountId)} read={() => readRecordRows(strengthData)}>
      {({ rows, exercises }) => {
        return rows.length === 0 ? (
          <AppText>{tWidgets('widgets.records.empty')}</AppText>
        ) : (
          <List plain>
            {rows.map(({ id, best }) => (
              <ListRow
                key={id}
                title={[exerciseName(exercises, id), formatDecimal(best.loadValue), best.loadUnit].join(' ')}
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

function Progress({ sessions, exercises }: { sessions: readonly WorkoutSession[]; exercises: readonly Exercise[] }) {
  const theme = useTheme();
  const { today } = useJournalContext();
  const trained = trainedExercises(sessions);
  const [picked, setPicked] = useState<Uuid | null>(null);
  const [weeks, setWeeks] = useState<number>(13);
  const id = picked ?? trained[0];
  if (!id) return <AppText>{tWidgets('widgets.sessions.empty')}</AppText>;
  const from = addDays(today, -7 * weeks);
  const { unit, points } = comparableProgress(sessions, id, from);
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
        {trained.map((value) => (
          <Chip
            key={value}
            text={exerciseName(exercises, value)}
            selected={value === id}
            onPress={() => setPicked(value)}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
        {PERIODS.map((value) => (
          <Chip
            key={value}
            text={pluralText(tWidgets('widgets.progress.weeks', { count: String(value) }), value)}
            selected={value === weeks}
            onPress={() => setWeeks(value)}
          />
        ))}
      </View>
      <Series
        title={tWidgets('widgets.progress.chart')}
        xLabel={tWidgets('widgets.week.x')}
        yLabel={unit}
        points={points.map((p) => ({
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
  const from = progressReadFrom(today);
  return (
    <Loaded id={readId(accountId, from)} read={() => readSessionsWithExercises(strengthData, from)}>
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
