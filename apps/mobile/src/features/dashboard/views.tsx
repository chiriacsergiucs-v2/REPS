import { Elapsed } from '../strength/Elapsed.tsx';
import { exercisesText } from '@reps/app-core/strength';
// The native widget views of the client home and the trainer home (F-098, Task 759): the default types here, the others in
// `views-more.tsx` and `views-trainer.tsx`. Each loads, empties and fails on its own (AC-F098-06). Texts are the web's keys.
import { energyLeft } from '@reps/app-core/food-energy-left';
import { consentData } from '@reps/domain-consent';
import { foodData, resolveGoal } from '@reps/domain-food';
import { strengthData, planProgress } from '@reps/domain-strength';
import { formatPercent, t, type MessageKey } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { FOOD_TODAY, WORKOUT_START } from '@reps/shared/dashboard-specs';
import { MY_CLIENTS, PENDING_INVITATIONS } from '@reps/shared/dashboard-specs-trainer';
import {
  AppText,
  Button,
  List,
  ListRow,
  ProgressRing,
  StatusBanner,
  TextButton,
  useTheme,
  HeroImage,
  useDesign,
  MacroBar,
} from '@reps/ui-native';
import type { AccountId } from '@reps/shared/ids';
import { useRouter } from 'expo-router';
import { useCallback, useContext, useRef, useState } from 'react';
import { View } from 'react-native';
import { DayTotalsLines } from '../food/DayScreen.tsx';
import { MacroTotals } from '../food/DaySections.tsx';
import { useJournalContext } from '../journal-context.ts';
import { clientHref, foodRoutes, strengthRoutes } from '../routes.ts';
import { clientLabel, sharedText } from '../coaching/format.ts';
import { LoadingLine } from '../ui.tsx';
import { WidgetContext } from '../widget-context.ts';
import { useLoad } from '../useLoad.ts';
import type { NativeViews } from './Host.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { CATALOGUE_HOME_VIEWS } from './views-catalogue.tsx';
import { MORE_HOME_VIEWS } from './views-more.tsx';
import { TRAINER_MORE_VIEWS } from './views-trainer.tsx';
import { isFrozen } from '../strength/finish-effect.ts';
import { setsText } from '../strength/shared.ts';

function FoodToday() {
  const theme = useTheme();
  const editing = useContext(WidgetContext)?.editing ?? false;
  const { accountId, today } = useJournalContext();
  const read = useCallback(
    () =>
      accountId
        ? foodData.getFoodDay({ date: today, accountId })
        : Promise.resolve({ ok: false as const, error: { kind: 'unauthenticated' } as const }),
    [accountId, today],
  );
  const [day, reload] = useLoad(read);
  const readGoals = useCallback(() => foodData.getGoals(), []);
  const [goals, reloadGoals] = useLoad(readGoals);
  const left =
    day.status === 'ready' && goals.status === 'ready'
      ? energyLeft({ goals: goals.value, date: today, totals: day.value.totals })
      : null;
  const targets = goals.status === 'ready' ? resolveGoal({ goals: goals.value, date: today, setBy: 'client' }) : null;
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      {day.status === 'loading' ? <LoadingLine quiet /> : null}
      {day.status === 'error' ? <RetryBlock onRetry={reload} error={day.error} /> : null}
      {day.status === 'ready' && day.value.entries.length === 0 ? <AppText>{t('journal.food.empty')}</AppText> : null}
      {goals.status === 'error' ? <RetryBlock onRetry={reloadGoals} error={goals.error} /> : null}
      {left ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing.space4 }}>
          <View style={{ flex: 1, minWidth: 140 }}>
            <AppText color="brand" weight="700">
              {t(left.over ? 'food.hero.over' : 'food.hero.left', { unit: t(`food.unit.${left.unit}`) })}
            </AppText>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: theme.spacing.space1 }}>
              <AppText variant="display">{left.amount}</AppText>
              <AppText color="muted">{t(`food.unit.${left.unit}`)}</AppText>
            </View>
            <AppText color="muted">
              {t('food.hero.of', { logged: left.logged, goal: left.goal, unit: t(`food.unit.${left.unit}`) })}
            </AppText>
          </View>
          <View style={{ alignItems: 'center', justifyContent: 'center' }}>
            <ProgressRing size={96} fraction={left.fraction} tone="brand" />
            <View style={{ position: 'absolute' }}>
              <AppText
                weight="700"
                accessibilityLabel={t('food.hero.used', {
                  percent: formatPercent(Math.round(left.fraction * 100)),
                })}
              >
                {formatPercent(Math.round(left.fraction * 100))}
              </AppText>
            </View>
          </View>
        </View>
      ) : null}
      {day.status === 'ready' && day.value.entries.length > 0 && accountId ? (
        <MacroTotals
          date={today}
          accountId={accountId}
          reloadKey={0}
          totals={day.value.totals}
          {...(targets ? { targets } : {})}
        />
      ) : null}
      {day.status === 'ready' ? <DayTotalsLines totals={day.value.totals} /> : null}
      <Button
        icon="plus"
        variant={editing ? 'secondary' : 'primary'}
        label={t('journal.addFood')}
        onPress={() => foodRoutes.addLabel(today)}
      />
      <TextButton label={t('journal.seeDay')} onPress={() => foodRoutes.day(today)} />
    </View>
  );
}

/** CMP-134: start or resume. An unconfirmed or unreadable draft is handled on the Workouts tab. */
function WorkoutStart() {
  const theme = useTheme();
  const design = useDesign();
  const { accountId, now, zone } = useJournalContext();
  const [draft, reload] = useLoad(() => strengthData.loadDraft(accountId as AccountId), { key: accountId });
  const [message, setMessage] = useState<MessageKey | null>(null);
  const starting = useRef(false); // a double press starts one workout
  if (draft.status === 'loading') return <LoadingLine quiet />;
  if (draft.status === 'error') return <RetryBlock onRetry={reload} error={draft.error} />;
  if (draft.value) {
    const progress = planProgress(draft.value);
    return isFrozen(draft.value) ? (
      <Button variant="secondary" label={t('nav.workouts')} onPress={() => strengthRoutes.workouts()} />
    ) : (
      <View style={{ gap: theme.spacing.space2 }}>
        <View>
          <HeroImage art={design === 'femeie' ? 'original-f-work' : 'original-b-work'} variant="banner" />
          <View
            style={{
              position: 'absolute',
              top: theme.spacing.space2,
              right: theme.spacing.space2,
              paddingVertical: theme.spacing.space1,
              paddingHorizontal: theme.spacing.space2,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.surface200,
            }}
          >
            <AppText variant="caption" color="brand">
              {t('workouts.inProgress')}
            </AppText>
          </View>
        </View>
        <AppText variant="caption" color="muted">
          {t('workouts.todaySession')}
        </AppText>
        {draft.value.routine ? <AppText weight="700">{draft.value.routine.name}</AppText> : null}
        <AppText>
          {[draft.value.sets.length > 0 ? exercisesText(draft.value.sets) : null, setsText(draft.value.sets.length)]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
        <Elapsed startedAt={draft.value.startedAt} now={now} />
        {progress ? (
          <MacroBar
            label={t('workouts.sessionProgress')}
            valueText={t('active.planProgress', { done: String(progress.done), total: String(progress.total) })}
            fraction={progress.total > 0 ? progress.done / progress.total : 0}
            tone="fresh"
          />
        ) : null}
        <Button label={t('journal.resumeWorkout')} onPress={() => strengthRoutes.active()} />
      </View>
    );
  }
  const start = async () => {
    if (!accountId || starting.current) return;
    starting.current = true;
    setMessage(null);
    const started = await strengthData.startDraft({ accountId, now: now(), zone });
    starting.current = false;
    if (started.ok) return strengthRoutes.active();
    // A draft started meanwhile: the Workouts tab offers continue or discard (BR-022).
    if (started.error.kind === 'session_active') return strengthRoutes.workouts();
    setMessage(
      started.error.kind === 'unreadable'
        ? 'workouts.draftUnreadable'
        : started.error.kind === 'id_unavailable'
          ? 'error.generic'
          : 'active.storageUnavailable',
    );
  };
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <Button variant="secondary" label={t('journal.startWorkout')} onPress={() => void start()} />
      {message ? <StatusBanner tone="error" message={t(message)} /> : null}
    </View>
  );
}

function MyClients() {
  const theme = useTheme();
  const router = useRouter();
  const read = useCallback(() => consentData.listMyConnections(), []);
  const [connections, reload] = useLoad(read);
  if (connections.status === 'loading') return <LoadingLine quiet />;
  if (connections.status === 'error') return <RetryBlock onRetry={reload} error={connections.error} />;
  const clients = connections.value.filter((c) => c.myPosition === 'trainer');
  if (clients.length === 0) {
    return (
      <View style={{ gap: theme.spacing.space2 }}>
        <AppText>{t('conn.noClients')}</AppText>
        <Button label={t('conn.invite')} variant="secondary" onPress={() => router.push('/invite')} />
      </View>
    );
  }
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <List>
        {clients.map((c) => (
          <ListRow
            key={c.relationshipId}
            title={clientLabel(c)}
            subtitle={sharedText(c)}
            onPress={() => router.push(clientHref(c.relationshipId))}
          />
        ))}
      </List>
    </View>
  );
}

function PendingInvitations() {
  const router = useRouter();
  const read = useCallback(() => consentData.listPendingInvitations(), []);
  const [pending, reload] = useLoad(read);
  if (pending.status === 'loading') return <LoadingLine quiet />;
  if (pending.status === 'error') return <RetryBlock onRetry={reload} error={pending.error} />;
  if (pending.value.length === 0) return <AppText>{tWidgets('trainerWidgets.pending.none')}</AppText>;
  return (
    <List plain>
      <ListRow title={t('conn.pending', { n: String(pending.value.length) })} onPress={() => router.push('/pending')} />
    </List>
  );
}

export const CLIENT_HOME_VIEWS: NativeViews = {
  [FOOD_TODAY.type]: { title: () => t('journal.food.heading'), render: () => <FoodToday /> },
  [WORKOUT_START.type]: { title: () => t('journal.workout.heading'), render: () => <WorkoutStart /> },
  ...MORE_HOME_VIEWS,
  ...CATALOGUE_HOME_VIEWS,
};

export const TRAINER_HOME_VIEWS: NativeViews = {
  [MY_CLIENTS.type]: { title: () => t('conn.myClients'), render: () => <MyClients /> },
  [PENDING_INVITATIONS.type]: {
    title: () => tWidgets('trainerWidgets.pending.title'),
    render: () => <PendingInvitations />,
  },
  ...TRAINER_MORE_VIEWS,
};
