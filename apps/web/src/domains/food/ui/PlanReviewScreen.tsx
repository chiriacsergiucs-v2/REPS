// SCR-086 Plan review and swap (Task 175, PT-236; F-113; drawing UI-162): one day of the week's plan; a meal is locked
// (C-FO-87) or, for a recipe, swapped for another of the owner's recipes (C-FO-86, C-FO-88). Each saves at once with the
// held operation id (ADR-010) and the revision seen. A locked meal shows "Blocat" and offers only the unlock (C-FO-89,
// Question 859; Task 175, acceptance 2: the drawing's swap button on a locked row is not followed). Not built from the
// drawing: the portions stepper and "Salvează planul"; it names no way to pick the meal and no unit or step.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import { planItemMeta, planRowTitle } from '@reps/app-core/plan';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import {
  planDates,
  type FoodPlanDiary,
  type MealPlan,
  type MealPlanError,
  type MealPlanItem,
  type PlanItemEnergy,
  type SwapCandidate,
} from '@reps/domain-food';
import { weekStartOf, type Weekday } from '@reps/domain-food/model';
import type { CivilDate } from '@reps/shared/time';
import {
  BackControl,
  Button,
  ConfirmDialog,
  DateStepper,
  Dialog,
  ListRow,
  LoadingState,
  readFailureText,
  StatusTag,
  useDocumentTitle,
  ReadError,
} from '../../../ui-kit/index.ts';
import { dayItems, usePlanWeeks, type PlanAdapters } from './plan-week.ts';
import { baseCommandMessage, shortDate, type FoodContext } from './shared.ts';
import './food.css';

export interface PlanReviewScreenProps extends FoodContext, PlanAdapters {
  /** SCR-082, the parent. */
  planPath: string;
  /** C-FO-85 (Task 323), passed only while F-129 is enabled. */
  diary?: FoodPlanDiary;
}

export function PlanReviewScreen(props: PlanReviewScreenProps): ReactElement {
  const { accountId, today, online, nav, plans, planPath } = props;
  const weeks = usePlanWeeks(props, accountId);
  const [date, setDate] = useState<CivilDate>(today);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [swapping, setSwapping] = useState<{ plan: MealPlan; item: MealPlanItem } | null>(null);
  const inFlight = useRef(false);
  const [asking, setAsking] = useState(false);
  const [adding, setAdding] = useState(false);
  // A lock or an unlock removes its own button, so the row's opposite button, which names the meal, takes the focus.
  const focusRow = useRef<string | null>(null);
  const takeFocus = (itemId: string) => (element: HTMLElement | null) => {
    if (!element || focusRow.current !== itemId) return;
    focusRow.current = null;
    element.focus();
  };
  useDocumentTitle(tPlan('food.plan.review'));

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
  // Kept apart from a command's error, and tied to its revision: it is shown only for the plan on screen.
  const [energyFailure, setEnergyFailure] = useState<{ revision: string; text: string } | null>(null);
  const [energyTry, setEnergyTry] = useState(0);
  useEffect(() => {
    if (planId === null || revision === null) return;
    let live = true;
    void plans.listItemEnergy({ accountId, planId }).then((result) => {
      if (!live) return;
      if (!result.ok) return setEnergyFailure({ revision, text: readFailureText(result.error) });
      setEnergyFailure(null);
      setRead({ revision, map: new Map(result.value.map((row) => [row.itemId as string, row])) });
    });
    return () => {
      live = false;
    };
  }, [plans, accountId, planId, revision, energyTry]);

  /** Runs one item command; the answer, or the current plan of a stale revision, replaces what is shown. */
  const run = async (
    command: 'food_lock_plan_item' | 'food_unlock_plan_item' | 'food_swap_plan_item',
    itemId: string,
    input: object,
    send: (operationId: Parameters<typeof plans.lockItem>[1]) => ReturnType<typeof plans.lockItem>,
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
    if (done.ok) {
      if (command !== 'food_swap_plan_item') focusRow.current = itemId;
      else {
        // The row's new text, "meal · recipe", is what a swap changes.
        const swapped = done.value.items.find((item) => item.id === itemId);
        if (data && swapped) setSaid(planRowTitle(data, swapped));
      }
      return weeks.adopt(done.value);
    }
    fail(done.error);
  };

  /** Writes the day's planned meals to the diary; reached only from the confirm dialog. */
  const addDay = async (current: MealPlan): Promise<void> => {
    if (inFlight.current || !props.diary) return;
    if (!online) return setError(t('error.offlineWrite'));
    const { diary, zone } = props;
    inFlight.current = true;
    setAdding(true);
    setError(null);
    setSaid('');
    const input = { planId: current.id, weekday, entryZone: zone };
    const done = await runWithPending(
      pendingKey(accountId, 'food_add_plan_day_to_diary', current.id, String(weekday)),
      input,
      (operationId) => diary.addDay(input, { operationId, accountId }),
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

  const fail = (failure: CommandError<MealPlanError>): void => {
    if (failure.kind === 'stale_revision' && 'current' in failure) {
      weeks.adopt(failure.current);
      return setError(t('conflict.title'));
    }
    if (failure.kind === 'locked') {
      weeks.reload();
      return setError(tPlan('food.plan.locked'));
    }
    const key: MessageKey = baseCommandMessage(failure) ?? 'error.generic';
    setError(t(key));
  };

  const lock = (current: MealPlan, item: MealPlanItem): void => {
    const input = { planId: current.id, baseRevision: current.revision, itemId: item.id };
    void run('food_lock_plan_item', item.id, input, (opts) => plans.lockItem(input, opts));
  };

  const unlock = (current: MealPlan, item: MealPlanItem): void => {
    const input = { planId: current.id, baseRevision: current.revision, itemId: item.id };
    void run('food_unlock_plan_item', item.id, input, (opts) => plans.unlockItem(input, opts));
  };

  const swap = (current: MealPlan, item: MealPlanItem, recipeId: SwapCandidate['id']): void => {
    const input = { planId: current.id, baseRevision: current.revision, itemId: item.id, recipeId };
    setSwapping(null);
    void run('food_swap_plan_item', item.id, input, (opts) => plans.swapItem(input, opts));
  };

  return (
    <div className="screen food">
      <BackControl label={t('action.back')} onPress={() => nav.back(planPath)} />
      <h1 tabIndex={-1} className="screen__title">
        {tPlan('food.plan.review')}
      </h1>
      <p>{tPlan('food.plan.reviewHint')}</p>
      <DateStepper
        mode="day"
        value={date}
        today={today}
        onChange={(next) => {
          setDate(next);
          setError(null);
          setSaid('');
        }}
      />
      <p role="alert" className="field__error">
        {error ?? ''}
      </p>
      <p role="status" className={said === tPlan('food.plan.diary.done') ? undefined : 'visually-hidden'}>
        {said}
      </p>
      {weeks.load.status === 'loading' ? <LoadingState rows={3} /> : null}
      {weeks.load.status === 'error' ? (
        <ReadError text={readFailureText(weeks.load.error)} onRetry={weeks.reload} />
      ) : null}
      {energyFailure && energyFailure.revision === revision ? (
        <ReadError
          text={energyFailure.text}
          onRetry={() => {
            setEnergyFailure(null);
            setEnergyTry((count) => count + 1);
          }}
        />
      ) : null}
      {data && items.length === 0 ? <p>{tPlan('food.plan.dayEmpty')}</p> : null}
      {data && plan && items.length > 0 ? (
        <ul className="food__list">
          {items.map((item) => {
            const title = planRowTitle(data, item);
            // Each row's buttons share their visible text, so the name adds the meal.
            const lockName = `${tPlan('food.plan.lock')}: ${title}`;
            const swapName = `${tPlan('food.plan.swap')}: ${title}`;
            const unlockName = `${tPlan('food.plan.unlock')}: ${title}`;
            return (
              <li key={item.id} className="food__entry">
                <span className="food__entry-text">
                  {title}
                  <span className="food__plan-meta">{planItemMeta(data, item, energies?.get(item.id))}</span>
                </span>
                {item.locked ? (
                  <>
                    <StatusTag tone="ok" text={tPlan('food.plan.locked')} />
                    <Button
                      variant="text"
                      buttonRef={takeFocus(item.id)}
                      busy={busyId === item.id}
                      locked={busyId !== null}
                      accessibleName={unlockName}
                      onPress={() => unlock(plan, item)}
                    >
                      {tPlan('food.plan.unlock')}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant="text"
                      buttonRef={takeFocus(item.id)}
                      busy={busyId === item.id}
                      locked={busyId !== null}
                      accessibleName={lockName}
                      onPress={() => lock(plan, item)}
                    >
                      {tPlan('food.plan.lock')}
                    </Button>
                    {item.recipeId !== null && data.recipes.some((r) => r.id !== item.recipeId) ? (
                      <Button
                        variant="text"
                        locked={busyId !== null}
                        accessibleName={swapName}
                        onPress={() => setSwapping({ plan, item })}
                      >
                        {tPlan('food.plan.swap')}
                      </Button>
                    ) : null}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
      {props.diary && plan && items.length > 0 ? (
        <Button variant="primary" busy={adding} locked={busyId !== null} onPress={() => setAsking(true)}>
          {tPlan('food.plan.diary.add')}
        </Button>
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
        <SwapDialog
          plans={plans}
          planId={swapping.plan.id}
          itemId={swapping.item.id}
          onClose={() => setSwapping(null)}
          onPick={(recipeId) => swap(plan ?? swapping.plan, swapping.item, recipeId)}
        />
      ) : null}
    </div>
  );
}

type Candidates =
  { kind: 'loading' } | { kind: 'ready'; recipes: SwapCandidate[] } | { kind: 'error'; error: { kind: string } };

function SwapDialog(props: {
  plans: PlanAdapters['plans'];
  planId: MealPlan['id'];
  itemId: MealPlanItem['id'];
  onClose(): void;
  onPick(recipeId: SwapCandidate['id']): void;
}): ReactElement {
  const { plans, planId, itemId, onClose, onPick } = props;
  const [found, setFound] = useState<Candidates>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void plans.listSwapCandidates({ planId, itemId }).then((result) => {
      if (live) setFound(result.ok ? { kind: 'ready', recipes: result.value } : { kind: 'error', error: result.error });
    });
    return () => {
      live = false;
    };
  }, [plans, planId, itemId, attempt]);
  const retry = () => {
    setFound({ kind: 'loading' });
    setAttempt((n) => n + 1);
  };

  return (
    <Dialog title={tPlan('food.plan.swap')} open onClose={onClose}>
      {found.kind === 'loading' ? <LoadingState rows={2} /> : null}
      {found.kind === 'error' ? (
        <ReadError
          text={found.error.kind === 'locked' ? tPlan('food.plan.locked') : readFailureText(found.error)}
          // A locked meal stays locked: only a failed read is worth another try.
          {...(found.error.kind === 'locked' ? {} : { onRetry: retry })}
        />
      ) : null}
      <p role="status">{found.kind === 'ready' && found.recipes.length === 0 ? tPlan('food.plan.noSwap') : null}</p>
      {found.kind === 'ready' && found.recipes.length > 0 ? (
        <ul className="food__list">
          {found.recipes.map((recipe) => (
            <li key={recipe.id}>
              <ListRow title={recipe.name} onPress={() => onPick(recipe.id)} />
            </li>
          ))}
        </ul>
      ) : null}
    </Dialog>
  );
}
