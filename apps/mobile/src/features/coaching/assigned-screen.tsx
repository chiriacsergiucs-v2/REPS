// SCR-126 Assigned workouts on the phone (web: coaching/ui/AssignedWorkoutsScreen.tsx; Task 1021, F-011): what trainers
// assigned, grouped by the week it was originally assigned, each with its own version's exercises. The client can move an
// upcoming one to another day (Task 1045, F-074); the database answers only assignments of an accepted relationship and
// decides what may move (ADR-009).
import { coachingPlans, type AssignedWorkout, type PlanExercise } from '@reps/domain-coaching';
import { formatCivilDate, formatDecimal, pluralText, t } from '@reps/i18n';
import { tMoveAssignment } from '@reps/i18n/move-assignment';
import { tS4 } from '@reps/i18n/screens-s4';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { parseCivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  Card,
  HeroImage,
  Icon,
  Screen,
  StatusBanner,
  TextButton,
  useTheme,
  type IconName,
} from '@reps/ui-native';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { DateField } from '../DateField.tsx';
import { FEATURE_F_074 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { strengthRoutes } from '../routes.ts';
import { LoadingLine, useAccountGuard } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { usePlanCommand } from './plan-run.ts';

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

/** A small tinted pill with an icon, as drawn above a workout and above the title. */
function Pill({ icon, text, tone = 'focus' }: { icon: IconName; text: string; tone?: 'focus' | 'fresh' }) {
  const theme = useTheme();
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.space2,
        borderRadius: theme.radius.pill,
        backgroundColor: `${theme.colors[tone]}1f`,
        paddingHorizontal: theme.spacing.space2 + theme.spacing.space1,
        paddingVertical: theme.spacing.space1,
      }}
    >
      <Icon name={icon} color={theme.colors[tone]} />
      <AppText variant="caption" color={tone} weight="700">
        {text}
      </AppText>
    </View>
  );
}

export function AssignedScreen() {
  const guard = useAccountGuard();
  if ('redirect' in guard) return guard.redirect;
  return <Assigned accountId={guard.accountId} />;
}

function Assigned({ accountId }: { accountId: AccountId }) {
  const read = useCallback(() => coachingPlans.listAssignedWorkouts({ clientId: accountId }), [accountId]);
  const [loaded, reload] = useLoad(read);
  const theme = useTheme();
  const { today } = useJournalContext();
  const command = usePlanCommand(accountId);
  const [moving, setMoving] = useState<{ id: Uuid; day: string } | null>(null);
  // The workout the last message is about: it is shown in that card.
  const [aimed, setAimed] = useState<Uuid | null>(null);

  const open = (workout: AssignedWorkout): void => {
    if (command.busy) return;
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
      (operationId) => coachingPlans.moveAssignment(input, { operationId, accountId }),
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
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
        <View style={{ flex: 1, gap: theme.spacing.space2 }}>
          <Pill icon="people" text={tS4('assigned.fromTrainer')} />
          <AppText accessibilityRole="header" variant="title">
            {tS4('assigned.title')}
          </AppText>
        </View>
        <HeroImage art="antrenamente-primite" variant="thumb" />
      </View>
      {loaded.status === 'loading' ? <LoadingLine /> : null}
      {loaded.status === 'error' ? <RetryBlock error={loaded.error} onRetry={reload} /> : null}
      {loaded.status === 'ready' && loaded.value.length === 0 ? (
        <>
          <AppText>{tS4('assigned.empty')}</AppText>
          <TextButton label={tS4('assigned.emptyAction')} onPress={strengthRoutes.workouts} />
        </>
      ) : null}
      {[...weeks].map(([week, workouts]) => (
        <View key={week} style={{ gap: theme.spacing.space2 + theme.spacing.space1 }}>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: theme.spacing.space2,
            }}
          >
            <AppText accessibilityRole="header" size={18}>
              {tS4('assigned.week', { date: formatCivilDate(week, 'long') })}
            </AppText>
            <AppText variant="caption" color="muted">
              {pluralText(tS4('assigned.count', { n: String(workouts.length) }), workouts.length)}
            </AppText>
          </View>
          {[...workouts]
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
            .map((w) => (
              <Card key={w.id}>
                <Pill icon="calendar" text={tS4('assigned.due', { date: formatCivilDate(w.dueDate) })} />
                {w.dueDate !== w.originalDueDate ? (
                  <Pill
                    icon="clock"
                    tone="fresh"
                    text={tS4('assigned.moved', { date: formatCivilDate(w.originalDueDate) })}
                  />
                ) : null}
                <AppText accessibilityRole="header" size={20}>
                  {w.name}
                </AppText>
                {w.content.exercises.map((e, index) => (
                  <View
                    key={index}
                    style={{
                      flexDirection: 'row',
                      gap: theme.spacing.space2,
                      paddingVertical: theme.spacing.space2,
                      borderTopWidth: index === 0 ? 0 : 1,
                      borderTopColor: theme.colors.cardBorder,
                    }}
                  >
                    <Icon name="check" color={theme.colors.brand} />
                    <AppText>{exerciseText(e)}</AppText>
                  </View>
                ))}
                {w.content.note ? <AppText>{w.content.note}</AppText> : null}
                {FEATURE_F_074 && moving?.id === w.id ? (
                  <>
                    <DateField
                      label={tMoveAssignment('move.day')}
                      value={moving.day}
                      onChange={(day) => setMoving({ id: w.id, day })}
                      initial={today}
                    />
                    <AppText variant="caption" color="muted">
                      {tMoveAssignment('move.weekStays')}
                    </AppText>
                    <Button label={t('action.save')} disabled={command.busy} onPress={() => void move(w, moving.day)} />
                    <Button
                      variant="secondary"
                      label={t('action.cancel')}
                      disabled={command.busy}
                      onPress={() => {
                        command.setMessage(null);
                        setMoving(null);
                      }}
                    />
                  </>
                ) : FEATURE_F_074 && w.dueDate >= today ? (
                  <Button
                    variant="secondary"
                    label={tMoveAssignment('move.open')}
                    accessibilityLabel={tMoveAssignment('move.openNamed', {
                      name: w.name,
                      date: formatCivilDate(w.dueDate),
                    })}
                    onPress={() => open(w)}
                  />
                ) : null}
                {aimed === w.id && command.message ? (
                  <StatusBanner tone={command.message.tone} message={command.message.text} />
                ) : null}
              </Card>
            ))}
        </View>
      ))}
    </Screen>
  );
}
