// SCR-126 Assigned workouts on the phone (web: coaching/ui/AssignedWorkoutsScreen.tsx; Task 1021, F-011): what trainers
// assigned, grouped by the week it was originally assigned, each with its own version's exercises. Read only; the
// database answers only assignments of an accepted relationship (ADR-009).
import { coachingPlans, type AssignedWorkout, type PlanExercise } from '@reps/domain-coaching';
import { formatCivilDate, formatDecimal, pluralText, t } from '@reps/i18n';
import { tS4 } from '@reps/i18n/screens-s4';
import type { AccountId } from '@reps/shared/ids';
import {
  AppText,
  BackControl,
  Card,
  HeroImage,
  Icon,
  Screen,
  TextButton,
  useTheme,
  type IconName,
} from '@reps/ui-native';
import { router } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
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
              </Card>
            ))}
        </View>
      ))}
    </Screen>
  );
}
