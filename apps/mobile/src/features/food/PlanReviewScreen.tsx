// SCR-086 Plan review and swap (F-113; web: food/ui/PlanReviewScreen.tsx, the specification): one day of the week's plan; a
// meal is locked (C-FO-87) or, for a recipe, swapped for another of the owner's recipes (C-FO-86, C-FO-88). Each saves at
// once with the held operation id (ADR-010) and the revision seen. A locked meal offers only the unlock (Question 859).
// With F-129 the day's meals can be written to the diary (C-FO-85) after a question.
import { dayItems, planItemMeta, planRowTitle } from '@reps/app-core/plan';
import { t } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/food-keys';
import { tPlan } from '@reps/i18n/food-plan';
import {
  foodPlanDiary,
  foodPlans,
  planDates,
  weekStartOf,
  type MealPlan,
  type MealPlanError,
  type MealPlanItem,
  type PlanItemEnergy,
  type SwapCandidate,
  type Weekday,
} from '@reps/domain-food';
import type { CivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  BottomSheet,
  Button,
  ConfirmDialog,
  List,
  ListRow,
  Screen,
  StatusBanner,
  useTheme,
} from '@reps/ui-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { FEATURE_F_129 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { readFailureText } from '../read-failure.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes } from '../routes.ts';
import { LoadingLine, Row } from '../ui.tsx';
import { DayStepper } from './DayStepper.tsx';
import { shortDate } from './shared.ts';
import { usePlanWeeks } from './use-plan-weeks.ts';

export function PlanReviewScreen() {
  const theme = useTheme();
  const { accountId, today, online, zone } = useJournalContext();
  const weeks = usePlanWeeks(accountId);
  const [date, setDate] = useState<CivilDate>(today);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [swapping, setSwapping] = useState<{ plan: MealPlan; item: MealPlanItem } | null>(null);
  const inFlight = useRef(false);
  const [asking, setAsking] = useState(false);
  const [adding, setAdding] = useState(false);

  const data = weeks.load.status === 'ready' ? weeks.load.value : null;
  const weekStart = weekStartOf(date);
  const plan = data ? weeks.planOf(data, weekStart) : null;
  const dates = planDates(weekStart);
  const weekday = (dates.ok ? dates.value.indexOf(date) + 1 : 1) as Weekday;
  const items = data && plan ? dayItems(plan.items, data.slots, weekday) : [];
  // The energy of each item comes from the database (ADR-052) and is read again when the plan changes.
  const [read, setRead] = useState<{ revision: string; map: ReadonlyMap<string, PlanItemEnergy> } | null>(null);
  const planId = plan?.id ?? null;
  const revision = plan ? `${plan.id} ${plan.revision}` : null;
  // Energy read for another revision is not shown: after a swap it belongs to the old recipe.
  const energies = read && read.revision === revision ? read.map : null;
  const [energyFailure, setEnergyFailure] = useState<{ revision: string; text: string } | null>(null);
  const [energyTry, setEnergyTry] = useState(0);
  useEffect(() => {
    if (accountId === null || planId === null || revision === null) return;
    let live = true;
    void foodPlans.listItemEnergy({ accountId, planId }).then((result) => {
      if (!live) return;
      if (!result.ok) return setEnergyFailure({ revision, text: readFailureText(result.error) });
      setEnergyFailure(null);
      setRead({ revision, map: new Map(result.value.map((row) => [row.itemId as string, row])) });
    });
    return () => {
      live = false;
    };
  }, [accountId, planId, revision, energyTry]);

  if (accountId === null) return null;

  const fail = (failure: CommandError<MealPlanError>): void => {
    if (failure.kind === 'stale_revision' && 'current' in failure) {
      weeks.adopt(failure.current);
      return setError(t('conflict.title'));
    }
    if (failure.kind === 'locked') {
      weeks.reload();
      return setError(tPlan('food.plan.locked'));
    }
    setError(t(baseCommandMessage(failure) ?? 'error.generic'));
  };

  /** Runs one item command; the answer, or the current plan of a stale revision, replaces what is shown. */
  const run = async (
    command: 'food_lock_plan_item' | 'food_unlock_plan_item' | 'food_swap_plan_item',
    itemId: string,
    input: object,
    send: (opts: Parameters<typeof foodPlans.lockItem>[1]) => ReturnType<typeof foodPlans.lockItem>,
  ): Promise<void> => {
    if (inFlight.current) return;
    if (!online) return setError(t('error.offlineWrite'));
    inFlight.current = true;
    setBusyId(itemId);
    setError(null);
    setSaid('');
    const done = await runWithPending(pendingKey(accountId, command, itemId), input, (operationId) =>
      send({ operationId, accountId }),
    );
    inFlight.current = false;
    setBusyId(null);
    if (!done.ok) return fail(done.error);
    // The row's new text, "meal · recipe", is what a swap changes.
    const swapped = command === 'food_swap_plan_item' ? done.value.items.find((item) => item.id === itemId) : undefined;
    if (data && swapped) setSaid(planRowTitle(data, swapped));
    weeks.adopt(done.value);
  };

  /** Writes the day's planned meals to the diary; reached only from the confirm dialog. */
  const addDay = async (current: MealPlan): Promise<void> => {
    if (inFlight.current) return;
    if (!online) return setError(t('error.offlineWrite'));
    inFlight.current = true;
    setAdding(true);
    setError(null);
    setSaid('');
    const input = { planId: current.id, weekday, entryZone: zone };
    const done = await runWithPending(
      pendingKey(accountId, 'food_add_plan_day_to_diary', current.id, String(weekday)),
      input,
      (operationId) => foodPlanDiary.addDay(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setAdding(false);
    if (done.ok) return setSaid(tPlan('food.plan.diary.done'));
    const failure = done.error;
    if (failure.kind === 'invalid' && 'line' in failure && failure.line !== undefined) {
      return setError(tPlan('food.plan.diary.noValues', { line: String(failure.line) }));
    }
    fail(failure);
  };

  const refOf = (current: MealPlan, item: MealPlanItem) => ({
    planId: current.id,
    baseRevision: current.revision,
    itemId: item.id,
  });

  const lock = (current: MealPlan, item: MealPlanItem): void => {
    const input = refOf(current, item);
    void run('food_lock_plan_item', item.id, input, (opts) => foodPlans.lockItem(input, opts));
  };
  const unlock = (current: MealPlan, item: MealPlanItem): void => {
    const input = refOf(current, item);
    void run('food_unlock_plan_item', item.id, input, (opts) => foodPlans.unlockItem(input, opts));
  };
  const swap = (current: MealPlan, item: MealPlanItem, recipeId: SwapCandidate['id']): void => {
    const input = { ...refOf(current, item), recipeId };
    setSwapping(null);
    void run('food_swap_plan_item', item.id, input, (opts) => foodPlans.swapItem(input, opts));
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {tPlan('food.plan.review')}
      </AppText>
      <AppText>{tPlan('food.plan.reviewHint')}</AppText>
      <DayStepper
        date={date}
        today={today}
        onChange={(next) => {
          setError(null);
          setSaid('');
          setDate(next);
        }}
      />
      {error ? <StatusBanner tone="error" message={error} /> : null}
      {said ? <StatusBanner message={said} /> : null}
      {weeks.load.status === 'loading' ? <LoadingLine /> : null}
      {weeks.load.status === 'error' ? (
        <RetryBlock text={readFailureText(weeks.load.error)} onRetry={weeks.reload} />
      ) : null}
      {energyFailure && energyFailure.revision === revision ? (
        <RetryBlock
          text={energyFailure.text}
          onRetry={() => {
            setEnergyFailure(null);
            setEnergyTry((count) => count + 1);
          }}
        />
      ) : null}
      {data && items.length === 0 ? <AppText color="muted">{tPlan('food.plan.dayEmpty')}</AppText> : null}
      {data && plan
        ? items.map((item) => {
            const title = planRowTitle(data, item);
            // Each row's buttons share their visible text, so the name adds the meal.
            const named = (label: string) => ({ label, accessibilityLabel: `${label}: ${title}` });
            return (
              <View key={item.id} style={{ gap: theme.spacing.space1 }}>
                <ListRow title={title} subtitle={planItemMeta(data, item, energies?.get(item.id))} />
                {item.locked ? (
                  <Row>
                    <AppText>{tPlan('food.plan.locked')}</AppText>
                    <Button
                      variant="secondary"
                      {...named(tPlan('food.plan.unlock'))}
                      disabled={busyId !== null}
                      onPress={() => unlock(plan, item)}
                    />
                  </Row>
                ) : (
                  <Row>
                    <Button
                      variant="secondary"
                      {...named(tPlan('food.plan.lock'))}
                      disabled={busyId !== null}
                      onPress={() => lock(plan, item)}
                    />
                    {item.recipeId !== null && data.recipes.some((r) => r.id !== item.recipeId) ? (
                      <Button
                        variant="secondary"
                        {...named(tPlan('food.plan.swap'))}
                        disabled={busyId !== null}
                        onPress={() => setSwapping({ plan, item })}
                      />
                    ) : null}
                  </Row>
                )}
              </View>
            );
          })
        : null}
      {FEATURE_F_129 && plan && items.length > 0 ? (
        <Button
          label={tPlan('food.plan.diary.add')}
          disabled={adding || busyId !== null}
          onPress={() => setAsking(true)}
        />
      ) : null}
      <ConfirmDialog
        open={asking}
        title={tPlan('food.plan.diary.confirm', { day: shortDate(date, today) })}
        confirmLabel={tPlan('food.plan.diary.confirmAction')}
        cancelLabel={t('action.cancel')}
        tone="neutral"
        onConfirm={() => {
          setAsking(false);
          if (plan) void addDay(plan);
        }}
        onCancel={() => setAsking(false)}
      />
      {swapping ? (
        <SwapSheet
          planId={swapping.plan.id}
          itemId={swapping.item.id}
          onClose={() => setSwapping(null)}
          onPick={(recipeId) => swap(plan ?? swapping.plan, swapping.item, recipeId)}
        />
      ) : null}
    </Screen>
  );
}

type Candidates =
  { kind: 'loading' } | { kind: 'ready'; recipes: SwapCandidate[] } | { kind: 'error'; error: { kind: string } };

function SwapSheet(props: {
  planId: MealPlan['id'];
  itemId: MealPlanItem['id'];
  onClose(): void;
  onPick(recipeId: SwapCandidate['id']): void;
}) {
  const { planId, itemId, onClose, onPick } = props;
  const [found, setFound] = useState<Candidates>({ kind: 'loading' });
  useEffect(() => {
    let live = true;
    void foodPlans.listSwapCandidates({ planId, itemId }).then((result) => {
      if (live) setFound(result.ok ? { kind: 'ready', recipes: result.value } : { kind: 'error', error: result.error });
    });
    return () => {
      live = false;
    };
  }, [planId, itemId]);

  return (
    <BottomSheet
      open
      title={tPlan('food.plan.swap')}
      onClose={onClose}
      footer={<Button variant="secondary" label={t('action.close')} onPress={onClose} />}
    >
      {found.kind === 'loading' ? <LoadingLine /> : null}
      {found.kind === 'error' ? (
        <StatusBanner
          tone="error"
          message={found.error.kind === 'locked' ? tPlan('food.plan.locked') : readFailureText(found.error)}
        />
      ) : null}
      {found.kind === 'ready' && found.recipes.length === 0 ? (
        <StatusBanner message={tPlan('food.plan.noSwap')} />
      ) : null}
      {found.kind === 'ready' ? (
        <List>
          {found.recipes.map((recipe) => (
            <ListRow key={recipe.id} title={recipe.name} onPress={() => onPick(recipe.id)} />
          ))}
        </List>
      ) : null}
    </BottomSheet>
  );
}
