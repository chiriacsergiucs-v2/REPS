// The plan generator screen (F-129 from the goal, F-112 from the meal grid, F-110 from the training week; web:
// food/ui/PlanBuilderScreen.tsx, the specification): targets, day types, meals and recipes in; a draft week shown; saved
// only on the confirm button (C-FO-81) with the held operation id (ADR-010). The draft itself is built by
// `buildPlanDraft` in @reps/app-core, the same code as the web.
import {
  buildPlanDraft,
  chosenRecipes,
  PLAN_TITLE_KEY,
  PLAN_WEEKDAYS,
  typedPortionRecipes,
  type PlanData,
  type PlanVariant,
  type TrainingWeek,
} from '@reps/app-core/plan';
import { t, uniqueNames } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/food-keys';
import { tPlan } from '@reps/i18n/food-plan';
import { tB3 } from '@reps/i18n/goalready-b3';
import {
  foodData,
  foodPlans,
  foodRecipes,
  resolveGoal,
  weekStartOf,
  type DayType,
  type DraftPlan,
  type FoodGoal,
  type MealPlanInput,
  type RecipeSummary,
} from '@reps/domain-food';
import { inputText } from '@reps/shared/decimal';
import type { AccountId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { addDays, isoWeekday, type CivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  Checkbox,
  ChoiceGroup,
  Screen,
  StatusBanner,
  TextButton,
  TextField,
  useFormFocus,
} from '@reps/ui-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { readFailureText } from '../read-failure.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { LoadingLine, Section } from '../ui.tsx';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { useLoad } from '../useLoad.ts';
import { decimalText, energyText, shortDate, WEEKDAY_KEY } from './shared.ts';
import { usePlanWeeks } from './use-plan-weeks.ts';

export interface PlanBuilderScreenProps {
  /** `goal`: the targets are the goal's and are not edited; `training`: the day types come from the schedule. */
  variant: PlanVariant;
  /** The weekday by meal grid, passed only while F-112 is enabled. */
  grid: boolean;
  /** The day types of the training week that starts on this Monday (composed by the route). Must be stable. */
  readTrainingWeek?: (weekStart: CivilDate) => Promise<Result<TrainingWeek, { readonly kind: string }>>;
}

const DAY_TYPES: ReadonlyArray<DayType> = ['hard', 'easy', 'rest'];

export function PlanBuilderScreen(props: PlanBuilderScreenProps) {
  const { variant } = props;
  const { accountId } = useJournalContext();
  const weeks = usePlanWeeks(accountId);
  if (accountId === null) return null;

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {tPlan(PLAN_TITLE_KEY[variant])}
      </AppText>
      {variant === 'slots' ? <AppText>{tPlan('food.plan.slots.intro')}</AppText> : null}
      {variant === 'training' ? <AppText>{tPlan('food.plan.training.intro')}</AppText> : null}
      <PlanBuilderForm {...props} weeks={weeks} />
    </Screen>
  );
}

/** The generator form with its reads. The plan screen draws it inside "Plan nou" (`inline`) over its own weeks. */
export function PlanBuilderForm(
  props: PlanBuilderScreenProps & { weeks: ReturnType<typeof usePlanWeeks>; inline?: boolean },
) {
  const { weeks } = props;
  const { accountId, today } = useJournalContext();
  const readGoals = useCallback(() => foodData.getGoals(), []);
  const [goals, reloadGoals] = useLoad(readGoals, { key: accountId, onUnauthenticated: strengthRoutes.signIn });
  const readSummaries = useCallback(
    async () => (accountId === null ? { ok: true as const, value: [] } : foodRecipes.listSummaries({ accountId })),
    [accountId],
  );
  const [summaries, reloadSummaries] = useLoad(readSummaries, {
    key: accountId,
    onUnauthenticated: strengthRoutes.signIn,
  });
  if (accountId === null) return null;
  const loaded = weeks.load.status === 'ready' ? weeks.load.value : null;

  return (
    <>
      {weeks.load.status === 'loading' || goals.status === 'loading' || summaries.status === 'loading' ? (
        <LoadingLine />
      ) : null}
      {weeks.load.status === 'error' ? (
        <RetryBlock text={readFailureText(weeks.load.error)} onRetry={weeks.reload} />
      ) : null}
      {goals.status === 'error' ? <RetryBlock text={readFailureText(goals.error)} onRetry={reloadGoals} /> : null}
      {summaries.status === 'error' ? (
        <RetryBlock text={readFailureText(summaries.error)} onRetry={reloadSummaries} />
      ) : null}
      {loaded && goals.status === 'ready' && summaries.status === 'ready' ? (
        <Builder
          {...props}
          accountId={accountId}
          loaded={loaded}
          summaries={new Map(summaries.value.map((summary) => [summary.recipeId, summary]))}
          hasPlan={(weekStart) => weeks.planOf(loaded, weekStart) !== null}
          reload={weeks.reload}
          // Precedent of the meal ideas screen: the client's own goal, else the trainer's.
          goal={
            resolveGoal({ goals: goals.value, date: today, setBy: 'client' }) ??
            resolveGoal({ goals: goals.value, date: today, setBy: 'trainer' })
          }
        />
      ) : null}
    </>
  );
}

/** `shown`: a new number for each generated draft, so screen-reader focus moves to it again. */
type Preview = { draft: DraftPlan; input: MealPlanInput; shown: number };

function Builder(
  props: PlanBuilderScreenProps & {
    inline?: boolean;
    accountId: AccountId;
    loaded: PlanData;
    summaries: ReadonlyMap<RecipeSummary['recipeId'], RecipeSummary>;
    goal: FoodGoal | null;
    hasPlan(weekStart: CivilDate): boolean;
    reload(): void;
  },
) {
  const { accountId, variant, grid, loaded, goal, readTrainingWeek } = props;
  const { today, online } = useJournalContext();
  const [week, setWeek] = useState<'this' | 'next'>('this');
  const start = week === 'this' ? today : addDays(weekStartOf(today), 7);
  const weekStart = weekStartOf(start);
  const [targets, setTargets] = useState(() => ({
    energy: goal?.energy.unit === 'kcal' ? inputText(goal.energy.value) : '',
    protein: goal?.proteinG ? inputText(goal.proteinG) : '',
    carbs: goal?.carbohydrateG ? inputText(goal.carbohydrateG) : '',
  }));
  const [dayTypes, setDayTypes] = useState<TrainingWeek>({});
  const [schedule, setSchedule] = useState<'none' | 'loading' | 'ready' | 'empty' | 'failed'>(
    readTrainingWeek ? 'loading' : 'none',
  );
  // Every slot of every day starts planned: a plan without a selection means all of them (Task 319).
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [portions, setPortions] = useState<Readonly<Record<string, string>>>({});
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const generated = useRef(0);
  const { headingRef } = useFormFocus(preview ? String(preview.shown) : null);
  const [state, setState] = useState<'idle' | 'saving' | 'unconfirmed' | 'saved'>('idle');
  const exists = state !== 'saved' && state !== 'unconfirmed' && props.hasPlan(weekStart);
  const held = state === 'saving' || state === 'unconfirmed';
  const [edited, setEdited] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useConfirmLeave(state !== 'saved' && (edited || held));

  /** Any change of an input drops the shown draft, so what is confirmed is what is shown. */
  const edit = (change: () => void): void => {
    if (held) return;
    change();
    setEdited(true);
    setPreview(null);
    setError(null);
    setState('idle');
  };

  useEffect(() => {
    if (!readTrainingWeek) return;
    let live = true;
    void readTrainingWeek(weekStart).then((result) => {
      if (!live) return;
      setPreview(null);
      // The schedule fills only what the person has not picked for this week.
      if (result.ok) setDayTypes((picked) => ({ ...result.value, ...picked }));
      if (!result.ok) return setSchedule('failed');
      setSchedule(Object.keys(result.value).length === 0 ? 'empty' : 'ready');
    });
    return () => {
      live = false;
    };
  }, [readTrainingWeek, weekStart, attempt]);

  const mealName = (index: number): string => loaded.slots[index]?.label ?? '';
  const recipesChosen = chosenRecipes(loaded.recipes, loaded.slots, chosen);
  // Every meal lists the same recipes, so a checkbox's spoken name carries its meal; repeated names get an ordinal.
  const slotNames = uniqueNames(loaded.slots.map((slot) => slot.label));
  const recipeNames = uniqueNames(loaded.recipes.map((recipe) => recipe.name));

  const toggle = (set: ReadonlySet<string>, key: string, on: boolean): Set<string> => {
    const next = new Set(set);
    if (on) next.add(key);
    else next.delete(key);
    return next;
  };

  const generate = (): void => {
    setPreview(null);
    setError(null);
    const built = buildPlanDraft({
      variant,
      grid,
      goal,
      start,
      dayTypes,
      targets,
      off,
      chosen,
      portions,
      slots: loaded.slots,
      recipes: loaded.recipes,
      summaries: props.summaries,
    });
    if (!built.ok) return setError(built.error);
    setPreview({ ...built.value, shown: ++generated.current });
  };

  const save = async (): Promise<void> => {
    if (!preview || state === 'saving' || state === 'saved') return;
    if (!online) return setError(t('error.offlineWrite'));
    const { input } = preview;
    setState('saving');
    setError(null);
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_plan', 'new', input.weekStart),
      input,
      (operationId) => foodPlans.savePlan(input, { operationId, accountId }),
    );
    if (done.ok) {
      setState('saved');
      return props.reload();
    }
    const failure = done.error;
    // An offline retry sent nothing, so an earlier unconfirmed save stays unconfirmed and the inputs stay held.
    const stillUnconfirmed = failure.kind === 'unconfirmed' || (state === 'unconfirmed' && failure.kind === 'offline');
    setState(stillUnconfirmed ? 'unconfirmed' : 'idle');
    if (failure.kind === 'stale_revision') {
      props.reload();
      return setError(tPlan('food.plan.generate.exists'));
    }
    if (failure.kind === 'invalid' && failure.code === 'too_many') return setError(t('food.limit.rows'));
    setError(t(baseCommandMessage(failure) ?? 'error.generic'));
  };

  /** The portion as it will be saved. */
  const grams = (recipeId: string): string => {
    const item = preview?.input.items.find((i) => i.recipeId === recipeId);
    return item ? decimalText(item.portion) : '';
  };

  return (
    <>
      {/* While a save is in flight or unconfirmed the inputs are disabled, so they do not look editable. */}
      <ChoiceGroup
        legend={tPlan('food.plan.generate.week')}
        value={week}
        layout="segmented"
        disabled={held}
        options={[
          { value: 'this', label: tPlan('food.plan.generate.thisWeek') },
          { value: 'next', label: tPlan('food.plan.generate.nextWeek') },
        ]}
        onChange={(value) =>
          edit(() => {
            setWeek(value);
            // Day types read from the schedule belong to the week they were read for.
            if (readTrainingWeek && value !== week) {
              setDayTypes({});
              setSchedule('loading');
            }
          })
        }
      />

      <Section {...(props.inline && variant !== 'goal' ? {} : { title: tPlan('food.plan.generate.targets') })}>
        {variant === 'goal' ? (
          goal ? (
            <AppText>
              {tPlan('food.plan.generate.fromGoal', {
                energy: energyText(goal.energy.value, goal.energy.unit),
                protein: goal.proteinG === null ? '—' : decimalText(goal.proteinG),
                carbs: goal.carbohydrateG === null ? '—' : decimalText(goal.carbohydrateG),
              })}
            </AppText>
          ) : (
            <>
              <AppText>{tPlan('food.plan.generate.noGoal')}</AppText>
              <TextButton label={tPlan('food.plan.generate.goals')} onPress={foodRoutes.goals} />
            </>
          )
        ) : (
          (['energy', 'protein', 'carbs'] as const).map((field) => (
            <TextField
              key={field}
              label={tPlan(`food.plan.generate.${field}`)}
              value={targets[field]}
              keyboardType="decimal-pad"
              editable={!held}
              onChangeText={(raw) => edit(() => setTargets((prev) => ({ ...prev, [field]: raw })))}
            />
          ))
        )}
      </Section>

      <Section title={tPlan('food.plan.generate.dayTypes')}>
        {schedule === 'loading' ? <LoadingLine quiet /> : null}
        {schedule === 'empty' ? <AppText>{tPlan('food.plan.training.empty')}</AppText> : null}
        {schedule === 'failed' ? (
          <RetryBlock
            text={tPlan('food.plan.training.failed')}
            onRetry={() => {
              setSchedule('loading');
              setAttempt((n) => n + 1);
            }}
          />
        ) : null}
        {PLAN_WEEKDAYS.map((day) => (
          <ChoiceGroup<DayType>
            key={day}
            legend={t(WEEKDAY_KEY[day])}
            value={dayTypes[day] ?? null}
            disabled={held}
            options={DAY_TYPES.map((type) => ({ value: type, label: tPlan(`food.plan.generate.${type}`) }))}
            onChange={(type) => edit(() => setDayTypes((prev) => ({ ...prev, [day]: type })))}
          />
        ))}
      </Section>

      {grid ? (
        <>
          {PLAN_WEEKDAYS.map((day) => (
            <Section key={day} title={t(WEEKDAY_KEY[day])}>
              {loaded.slots.map((slot) => {
                const key = `${day} ${slot.id}`;
                return (
                  <Checkbox
                    key={slot.id}
                    label={tPlan('food.plan.slots.cell', { day: t(WEEKDAY_KEY[day]), meal: slot.label })}
                    checked={!off.has(key)}
                    disabled={held}
                    onChange={(on) => edit(() => setOff(toggle(off, key, !on)))}
                  />
                );
              })}
            </Section>
          ))}
          <Button
            variant="secondary"
            label={tPlan('food.plan.slots.all')}
            disabled={held}
            onPress={() => edit(() => setOff(new Set()))}
          />
        </>
      ) : null}

      {loaded.recipes.length === 0 ? <AppText>{tPlan('food.plan.generate.noRecipes')}</AppText> : null}
      {loaded.recipes.length > 0
        ? loaded.slots.map((slot, slotAt) => (
            <Section key={slot.id} title={tPlan('food.plan.generate.recipes', { meal: slot.label })}>
              {loaded.recipes.map((recipe, recipeAt) => {
                const key = `${slot.id} ${recipe.id}`;
                return (
                  <Checkbox
                    key={recipe.id}
                    label={recipe.name}
                    accessibilityLabel={[recipeNames[recipeAt] ?? recipe.name, slotNames[slotAt] ?? slot.label].join(
                      ', ',
                    )}
                    checked={chosen.has(key)}
                    disabled={held}
                    onChange={(on) => edit(() => setChosen(toggle(chosen, key, on)))}
                  />
                );
              })}
            </Section>
          ))
        : null}
      {typedPortionRecipes(recipesChosen, props.summaries).map((recipe) => (
        <TextField
          key={recipe.id}
          label={tPlan('food.plan.generate.portion', { recipe: recipe.name })}
          value={portions[recipe.id] ?? ''}
          keyboardType="decimal-pad"
          editable={!held}
          onChangeText={(raw) => edit(() => setPortions((prev) => ({ ...prev, [recipe.id]: raw })))}
        />
      ))}
      <AppText>{tB3('food.plan.generate.scaled')}</AppText>

      {error || (exists && !props.inline) ? (
        <StatusBanner tone="error" message={error ?? tPlan('food.plan.generate.exists')} />
      ) : null}
      {/* On the plan screen a stored plan is the usual case, so it is told without an alert. */}
      {exists && props.inline && !error ? <AppText color="muted">{tPlan('food.plan.generate.exists')}</AppText> : null}
      <Button label={tPlan('food.plan.generate.submit')} disabled={exists || held} onPress={generate} />

      {preview ? (
        <Section>
          <AppText ref={headingRef} accessibilityRole="header">
            {tPlan('food.plan.generate.preview')}
          </AppText>
          {preview.draft.days.map((day) => (
            <Section
              key={day.date}
              title={tPlan('food.plan.generate.day', {
                day: t(WEEKDAY_KEY[isoWeekday(day.date)]),
                date: shortDate(day.date, today),
              })}
            >
              <AppText color="muted">{tPlan(`food.plan.generate.${day.dayType}`)}</AppText>
              <AppText>
                {tPlan('food.plan.generate.dayTarget', {
                  energy: energyText(day.target.energyKcal, 'kcal'),
                  protein: decimalText(day.target.proteinG),
                  carbs: decimalText(day.target.carbohydrateG),
                  fat: decimalText(day.target.fatG),
                })}
              </AppText>
              {day.meals.map((recipe, position) => (
                <AppText key={position}>
                  {tPlan('food.plan.generate.meal', {
                    meal: mealName(day.mealIndexes?.[position] ?? position),
                    recipe: recipe.name,
                    grams: grams(recipe.id),
                  })}
                </AppText>
              ))}
            </Section>
          ))}
          <Button
            label={tPlan('food.plan.generate.save')}
            disabled={state === 'saving' || state === 'saved' || exists}
            onPress={() => void save()}
          />
        </Section>
      ) : null}
      {state === 'saved' ? (
        <>
          <StatusBanner message={tPlan('food.plan.generate.saved')} />
          {props.inline ? null : <TextButton label={tPlan('food.plan.generate.open')} onPress={foodRoutes.plan} />}
        </>
      ) : null}
    </>
  );
}
