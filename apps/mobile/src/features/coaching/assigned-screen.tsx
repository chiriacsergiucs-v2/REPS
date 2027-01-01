// SCR-126 Assigned workouts on the phone (web: coaching/ui/AssignedWorkoutsScreen.tsx; Task 1021, F-011): what trainers
// assigned, grouped by the week it was originally assigned, each with its own version's exercises. Read only; the
// database answers only assignments of an accepted relationship (ADR-009).
import { coachingPlans, type AssignedWorkout, type PlanExercise } from '@reps/domain-coaching';
import { formatCivilDate, formatDecimal, pluralText, t } from '@reps/i18n';
import { tS4 } from '@reps/i18n/screens-s4';
import type { AccountId } from '@reps/shared/ids';
import { AppText, BackControl, Card, HeroImage, Screen, TextButton } from '@reps/ui-native';
import { router } from 'expo-router';
import { useCallback } from 'react';
import { RetryBlock } from '../RetryBlock.tsx';
import { strengthRoutes } from '../routes.ts';
import { LoadingLine, useAccountGuard } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';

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

export function AssignedScreen() {
  const guard = useAccountGuard();
  if ('redirect' in guard) return guard.redirect;
  return <Assigned accountId={guard.accountId} />;
}

function Assigned({ accountId }: { accountId: AccountId }) {
  const read = useCallback(() => coachingPlans.listAssignedWorkouts({ clientId: accountId }), [accountId]);
  const [loaded, reload] = useLoad(read);
  const weeks = new Map<AssignedWorkout['countedWeek'], AssignedWorkout[]>();
  if (loaded.status === 'ready') {
    for (const workout of [...loaded.value].sort((a, b) => b.countedWeek.localeCompare(a.countedWeek))) {
      weeks.set(workout.countedWeek, [...(weeks.get(workout.countedWeek) ?? []), workout]);
    }
  }
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      <HeroImage art="antrenamente-primite" variant="banner" />
      <AppText accessibilityRole="header" variant="title">
        {tS4('assigned.title')}
      </AppText>
      {loaded.status === 'loading' ? <LoadingLine /> : null}
      {loaded.status === 'error' ? <RetryBlock error={loaded.error} onRetry={reload} /> : null}
      {loaded.status === 'ready' && loaded.value.length === 0 ? (
        <>
          <AppText>{tS4('assigned.empty')}</AppText>
          <TextButton label={tS4('assigned.emptyAction')} onPress={strengthRoutes.workouts} />
        </>
      ) : null}
      {[...weeks].map(([week, workouts]) => (
        <Card key={week}>
          <AppText accessibilityRole="header">{tS4('assigned.week', { date: formatCivilDate(week, 'long') })}</AppText>
          {[...workouts]
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
            .map((w) => (
              <Card key={w.id}>
                <AppText accessibilityRole="header">{w.name}</AppText>
                <AppText variant="caption" color="muted">
                  {tS4('assigned.due', { date: formatCivilDate(w.dueDate) })}
                </AppText>
                {w.dueDate !== w.originalDueDate ? (
                  <AppText variant="caption" color="muted">
                    {tS4('assigned.moved', { date: formatCivilDate(w.originalDueDate) })}
                  </AppText>
                ) : null}
                {w.content.exercises.map((e, index) => (
                  <AppText key={index}>{exerciseText(e)}</AppText>
                ))}
                {w.content.note ? <AppText>{w.content.note}</AppText> : null}
              </Card>
            ))}
        </Card>
      ))}
    </Screen>
  );
}
