// The additional client-home widgets (F-098, ADR-033, Task 759; web: app/dashboard/widgets-more.tsx). The same existing
// reads and commands as the web, through the domain packages; each loads, empties and fails on its own (AC-F098-06).
// Texts are the web's keys.
import { coachingData } from '@reps/domain-coaching';
import { foodData, foodSeriesReads, type SeriesDay } from '@reps/domain-food';
import { EPLEY_MODEL, exerciseRecords, strengthData, type Equipment } from '@reps/domain-strength';
import { formatCivilDate, formatDateTime, formatDecimal, t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import {
  ESTIMATED_1RM,
  EXERCISE_REMINDERS,
  NUTRIENTS_VS_TARGETS,
  PLATE_SHORTCUT,
  QUICK_ENERGY,
  RECENT_NOTES,
  REPEAT_RECENT,
  WEEK_CALORIES,
} from '@reps/shared/dashboard-specs-more';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { addDays } from '@reps/shared/time';
import { AppText, BottomSheet, Button, useTheme } from '@reps/ui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { TargetProgress } from '../food/DaySections.tsx';
import { useJournalContext } from '../journal-context.ts';
import { Series } from '../overview/HistoryScreen.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { PlatesPanel } from '../strength/ExercisePanels.tsx';
import type { NativeViews } from './Host.tsx';
import { Loaded, readId } from './Loaded.tsx';

const NOTE_SESSIONS = 3;

/** F-094 and F-095: the day's amounts against the targets (SCR-011's own progress lines). */
function NutrientsVsTargets() {
  const theme = useTheme();
  const { accountId, today } = useJournalContext();
  if (!accountId) return null;
  return (
    <Loaded id={accountId} read={() => foodData.getNutrientTargets({ accountId })}>
      {(targets) =>
        targets.length === 0 ? (
          <View style={{ gap: theme.spacing.space2 }}>
            <AppText>{tWidgets('widgets.nutrients.empty')}</AppText>
            <Button variant="secondary" label={tWidgets('widgets.nutrients.set')} onPress={() => foodRoutes.goals()} />
          </View>
        ) : (
          <TargetProgress date={today} accountId={accountId} reloadKey={0} />
        )
      }
    </Loaded>
  );
}

/** F-017: the last 7 days of logged energy, drawn with its values listed under the line. */
function WeekCalories() {
  const { accountId, today } = useJournalContext();
  if (!accountId) return null;
  return (
    <Loaded id={readId(accountId, today)} read={() => foodSeriesReads.getDailySeries(addDays(today, -6), today)}>
      {(days: SeriesDay[]) => {
        const units = (['kcal', 'kJ'] as const).filter((unit) =>
          days.some((d) => d.totals.lines.some((l) => l.unit === unit)),
        );
        if (units.length === 0) return <AppText>{tWidgets('widgets.week.empty')}</AppText>;
        return units.map((unit) => (
          <Series
            key={unit}
            title={tWidgets('widgets.week.title')}
            xLabel={tWidgets('widgets.week.x')}
            yLabel={tWidgets('widgets.week.y', { unit: t(`food.unit.${unit}`) })}
            points={days.flatMap((d) => {
              const line = d.totals.lines.find((l) => l.unit === unit);
              return line
                ? [
                    {
                      label: formatCivilDate(d.totals.journalDate, 'dayMonth'),
                      value: Number(line.totalUnrounded),
                      text: formatDecimal(line.totalUnrounded, 0),
                    },
                  ]
                : [];
            })}
          />
        ));
      }}
    </Loaded>
  );
}

/** F-032: the newest entry of today with "Repetă", which opens the repeat screen. */
function RepeatRecent() {
  const { accountId, today } = useJournalContext();
  if (!accountId) return null;
  return (
    <Loaded id={readId(accountId, today)} read={() => foodData.getFoodDay({ date: today, accountId })}>
      {(day) => {
        const entry = day.entries[day.entries.length - 1];
        return entry ? (
          <Button
            variant="secondary"
            label={tWidgets('widgets.repeat.action', {
              food: entry.foodName ?? tWidgets('widgets.repeat.unnamed'),
            })}
            onPress={() => foodRoutes.repeat(entry.id)}
          />
        ) : (
          <AppText>{tWidgets('widgets.repeat.empty')}</AppText>
        );
      }}
    </Loaded>
  );
}

/** F-033: opens the direct energy form on today. */
function QuickEnergy() {
  const { today } = useJournalContext();
  return (
    <Button variant="secondary" label={tWidgets('widgets.energy.action')} onPress={() => foodRoutes.addEnergy(today)} />
  );
}

/** F-055: the best estimated one-rep max of the chosen exercise; the config holds only its id. */
function Estimated1RM({ exerciseId }: { exerciseId: string | undefined }) {
  const { accountId } = useJournalContext();
  if (!exerciseId) return <AppText>{tWidgets('widgets.oneRm.unset')}</AppText>;
  const id = exerciseId as Uuid;
  return (
    <Loaded
      id={readId(accountId, id)}
      read={async () => {
        const [sessions, exercises] = await Promise.all([
          strengthData.listExerciseSessions(id),
          strengthData.listExercises(),
        ]);
        if (!sessions.ok) return err(sessions.error);
        if (!exercises.ok) return err(exercises.error);
        return ok({ sessions: sessions.value, exercises: exercises.value });
      }}
    >
      {({ sessions, exercises }) => {
        const best = exerciseRecords({ exerciseId: id, sessions }).bestEstimate;
        if (!best) return <AppText>{tWidgets('widgets.oneRm.none')}</AppText>;
        const name = exercises.find((e) => e.id === id)?.name ?? '';
        return (
          <View accessible>
            <AppText>{[name, formatDecimal(best.estimate.value), best.estimate.unit].join(' ')}</AppText>
            <AppText variant="caption" color="muted">
              {t('exerciseHistory.estimate', { model: EPLEY_MODEL.name, version: `v${best.estimate.version}` })}
            </AppText>
          </View>
        );
      }}
    </Loaded>
  );
}

/** For a fixed layout (ADR-053), which has no choice of its own: the most recently trained exercise. */
export function LatestOneRM() {
  const { accountId } = useJournalContext();
  return (
    <Loaded id={readId(accountId)} read={() => strengthData.listSessions(null, null, 1)}>
      {(sessions) => {
        const first = [...(sessions[0]?.sets ?? [])].sort((a, b) => a.position - b.position)[0];
        return <Estimated1RM exerciseId={first?.exerciseId} />;
      }}
    </Loaded>
  );
}

/** The chooser of Estimated 1RM's "Configurează": one exercise becomes the whole config. */
function ExerciseChooser({ onPick }: { onPick: (exerciseId: string) => void }) {
  const theme = useTheme();
  const { accountId } = useJournalContext();
  return (
    <Loaded id={readId(accountId)} read={() => strengthData.listExercises()}>
      {(exercises) =>
        exercises.length === 0 ? (
          <AppText>{tWidgets('widgets.oneRm.noExercises')}</AppText>
        ) : (
          <View style={{ gap: theme.spacing.space2 }}>
            {exercises.map((exercise) => (
              <Button key={exercise.id} variant="secondary" label={exercise.name} onPress={() => onPick(exercise.id)} />
            ))}
          </View>
        )
      }
    </Loaded>
  );
}

/** F-051: the plate breakdown with the account's saved equipment, in a sheet. */
function PlateShortcut() {
  const [open, setOpen] = useState(false);
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [failed, setFailed] = useState<{ kind: string } | null>(null);
  const show = async () => {
    const found = await strengthData.equipment();
    // Without the saved equipment the form would open empty and save over it as a first one (revision 0).
    if (!found.ok) return setFailed(found.error);
    setFailed(null);
    setEquipment(found.value);
    setOpen(true);
  };
  if (failed) return <RetryBlock error={failed} onRetry={() => void show()} />;
  return (
    <>
      <Button variant="secondary" label={tWidgets('widgets.plates.action')} onPress={() => void show()} />
      {open ? (
        <BottomSheet open title={tWidgets('widgets.plates.title')} onClose={() => setOpen(false)}>
          <PlatesPanel
            equipment={equipment}
            initialTarget={{ value: '', unit: null }}
            onSaved={setEquipment}
            onStale={() => void show()}
            onInput={() => undefined}
            onClose={() => setOpen(false)}
          />
        </BottomSheet>
      ) : null}
    </>
  );
}

/** F-056: the account's own exercise reminders (owner only), with the exercise names. */
function ExerciseReminders() {
  const theme = useTheme();
  const { accountId } = useJournalContext();
  return (
    <Loaded
      id={readId(accountId)}
      read={async () => {
        const [reminders, exercises] = await Promise.all([strengthData.reminders(), strengthData.listExercises()]);
        if (!reminders.ok) return err(reminders.error);
        if (!exercises.ok) return err(exercises.error);
        return ok({ reminders: reminders.value, exercises: exercises.value });
      }}
    >
      {({ reminders, exercises }) => {
        const live = reminders.filter((r) => r.deletedAt === null);
        return live.length === 0 ? (
          <AppText>{tWidgets('widgets.reminders.empty')}</AppText>
        ) : (
          <View style={{ gap: theme.spacing.space2 }}>
            {live.map((r) => (
              <AppText key={r.exerciseId}>
                {[exercises.find((e) => e.id === r.exerciseId)?.name ?? '', r.body].join(' ')}
              </AppText>
            ))}
          </View>
        );
      }}
    </Loaded>
  );
}

/** F-022: the newest note of each of up to 3 sessions with unread trainer notes. */
function RecentTrainerNotes() {
  const theme = useTheme();
  const { accountId } = useJournalContext();
  return (
    <Loaded
      id={readId(accountId)}
      read={async () => {
        const unread = await coachingData.listUnreadNotes();
        if (!unread.ok) return err(unread.error);
        const rows = await Promise.all(
          unread.value.slice(0, NOTE_SESSIONS).map(async ({ sessionId }) => {
            const notes = await coachingData.listSessionNotes({ sessionId });
            return notes.ok ? ok({ sessionId, note: notes.value[notes.value.length - 1] }) : notes;
          }),
        );
        const found = [];
        for (const row of rows) {
          if (!row.ok) return err(row.error);
          found.push(row.value);
        }
        return ok(found);
      }}
    >
      {(rows) =>
        rows.length === 0 ? (
          <AppText>{tWidgets('widgets.notes.empty')}</AppText>
        ) : (
          <View style={{ gap: theme.spacing.space2 }}>
            {rows.map(({ sessionId, note }) => (
              <View key={sessionId} style={{ gap: theme.spacing.space1 }}>
                {note ? (
                  <AppText>
                    {tWidgets('widgets.notes.item', { author: note.authorName ?? note.authorEmail, body: note.body })}
                  </AppText>
                ) : null}
                <Button
                  variant="secondary"
                  label={tWidgets('widgets.notes.open')}
                  {...(note
                    ? {
                        accessibilityLabel: t('a11y.itemAction', {
                          action: tWidgets('widgets.notes.open'),
                          item: [note.authorName ?? note.authorEmail, formatDateTime(note.firstPublishedAt)].join(', '),
                        }),
                      }
                    : {})}
                  onPress={() => strengthRoutes.session(sessionId)}
                />
              </View>
            ))}
          </View>
        )
      }
    </Loaded>
  );
}

export const MORE_HOME_VIEWS: NativeViews = {
  [NUTRIENTS_VS_TARGETS.type]: {
    title: () => tWidgets('widgets.nutrients.title'),
    render: () => <NutrientsVsTargets />,
  },
  [WEEK_CALORIES.type]: { title: () => tWidgets('widgets.week.title'), render: () => <WeekCalories /> },
  [REPEAT_RECENT.type]: { title: () => tWidgets('widgets.repeat.title'), render: () => <RepeatRecent /> },
  [QUICK_ENERGY.type]: { title: () => tWidgets('widgets.energy.title'), render: () => <QuickEnergy /> },
  [ESTIMATED_1RM.type]: {
    title: () => tWidgets('widgets.oneRm.title'),
    render: (placement) => <Estimated1RM exerciseId={placement.config.exerciseId} />,
    configure: (onPick) => <ExerciseChooser onPick={(exerciseId) => onPick({ exerciseId })} />,
  },
  [PLATE_SHORTCUT.type]: { title: () => tWidgets('widgets.plates.title'), render: () => <PlateShortcut /> },
  [EXERCISE_REMINDERS.type]: { title: () => tWidgets('widgets.reminders.title'), render: () => <ExerciseReminders /> },
  [RECENT_NOTES.type]: { title: () => tWidgets('widgets.notes.title'), render: () => <RecentTrainerNotes /> },
};
