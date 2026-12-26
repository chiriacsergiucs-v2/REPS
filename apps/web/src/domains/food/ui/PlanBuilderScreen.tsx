// The plan generator screen (Tasks 318, 320, 322): targets, day types, meals and recipes in; a draft week shown; saved
// only on the confirm button (C-FO-81, source `generator`) with the held operation id (ADR-010). One screen, three
// entries: from the goal (F-129), from the meal grid (SCR-085, F-112) and from the training week (SCR-083, F-110).
// Nothing is derived that no rule gives: a meal of the day is a meal slot, the client says which recipes go to it and how
// many grams a portion has. Stored recipes carry no allergens or diet tags, so none is filtered, and the screen says so.
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import { pendingKey, runWithPending } from '@reps/backend';
import {
  draftToPlanInput,
  generatePlan,
  generatePlanFromGoal,
  PLAN_FAT_PLACES,
  type DayType,
  type DraftPlan,
  type FoodGoal,
  type GoalPlanError,
  type MealPlanInput,
  type PlanInput,
} from '@reps/domain-food';
import { readDecimal, resolveGoal, weekStartOf, type Weekday } from '@reps/domain-food/model';
import { compareDecimals, inputText, type Decimal } from '@reps/shared/decimal';
import type { Result } from '@reps/shared/result';
import { addDays, isoWeekday, type CivilDate } from '@reps/shared/time';
import {
  BackControl,
  Button,
  Checkbox,
  ChoiceGroup,
  LoadingState,
  NumberField,
  readFailureText,
  ReadError,
  useDiscardGuard,
  useDocumentTitle,
  useLoad,
} from '../../../ui-kit/index.ts';
import { usePlanWeeks, type PlanAdapters, type PlanData } from './plan-week.ts';
import { baseCommandMessage, decimalText, energyText, shortDate, WEEKDAY_KEY, type FoodContext } from './shared.ts';
import './food.css';

export type TrainingWeek = Partial<Record<Weekday, DayType>>;

export interface PlanBuilderScreenProps extends FoodContext, PlanAdapters {
  /** `goal`: the targets are the goal's and are not edited; `training`: the day types come from the schedule. */
  variant: 'goal' | 'slots' | 'training';
  /** The weekday by meal grid, passed only while F-112 is enabled. */
  grid: boolean;
  /** SCR-082. */
  planPath: string;
  /** The day types of the training week that starts on this Monday (composed in src/app). Must be stable. */
  readTrainingWeek?: (weekStart: CivilDate) => Promise<Result<TrainingWeek, { readonly kind: string }>>;
}

const WEEKDAYS: ReadonlyArray<Weekday> = [1, 2, 3, 4, 5, 6, 7];
const DAY_TYPES: ReadonlyArray<DayType> = ['hard', 'easy', 'rest'];
const TITLE = {
  goal: 'food.plan.generate.title',
  slots: 'food.plan.slots.title',
  training: 'food.plan.training.title',
} as const;

export function PlanBuilderScreen(props: PlanBuilderScreenProps): ReactElement {
  const { accountId, today, nav, data, planPath, variant } = props;
  const weeks = usePlanWeeks(props, accountId);
  const readGoals = useCallback(() => data.getGoals(), [data]);
  const [goals, reloadGoals] = useLoad<FoodGoal[], { readonly kind: string }>(readGoals);
  const title = tPlan(TITLE[variant]);
  const loaded = weeks.load.status === 'ready' ? weeks.load.value : null;
  useDocumentTitle(title);

  return (
    <div className="screen food">
      <BackControl label={t('action.back')} onPress={() => nav.back(planPath)} />
      <h1 tabIndex={-1} className="screen__title">
        {title}
      </h1>
      {variant === 'slots' ? <p>{tPlan('food.plan.slots.intro')}</p> : null}
      {variant === 'training' ? <p>{tPlan('food.plan.training.intro')}</p> : null}
      {weeks.load.status === 'loading' || goals.status === 'loading' ? <LoadingState rows={7} /> : null}
      {weeks.load.status === 'error' ? (
        <ReadError text={readFailureText(weeks.load.error)} onRetry={weeks.reload} />
      ) : null}
      {goals.status === 'error' ? <ReadError text={readFailureText(goals.error)} onRetry={reloadGoals} /> : null}
      {loaded && goals.status === 'ready' ? (
        <Builder
          {...props}
          loaded={loaded}
          hasPlan={(weekStart) => weeks.planOf(loaded, weekStart) !== null}
          reload={weeks.reload}
          // Precedent of the meal ideas screen: the client's own goal, else the trainer's.
          goal={
            resolveGoal({ goals: goals.value, date: today, setBy: 'client' }) ??
            resolveGoal({ goals: goals.value, date: today, setBy: 'trainer' })
          }
        />
      ) : null}
    </div>
  );
}

type Preview = { draft: DraftPlan; input: MealPlanInput };

function Builder(
  props: PlanBuilderScreenProps & {
    loaded: PlanData;
    goal: FoodGoal | null;
    hasPlan(weekStart: CivilDate): boolean;
    reload(): void;
  },
): ReactElement {
  const { accountId, today, online, nav, plans, planPath, variant, grid, loaded, goal, readTrainingWeek } = props;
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
  // A refused save is told beside the save button, not above the form's submit.
  const [saveError, setSaveError] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'unconfirmed' | 'saved'>('idle');
  const exists = state !== 'saved' && state !== 'unconfirmed' && props.hasPlan(weekStart);
  const held = state === 'saving' || state === 'unconfirmed';
  const [edited, setEdited] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const guard = useDiscardGuard(state !== 'saved' && (edited || held));

  /** Any change of an input drops the shown draft, so what is confirmed is what is shown. */
  const edit = (change: () => void): void => {
    if (held) return;
    change();
    setEdited(true);
    setPreview(null);
    setError(null);
    setSaveError(null);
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
  const chosenRecipes = loaded.recipes.filter((recipe) =>
    loaded.slots.some((slot) => chosen.has(`${slot.id} ${recipe.id}`)),
  );

  const positive = (raw: string): Decimal | null => {
    const value = readDecimal(raw);
    return value !== null && compareDecimals(value, '0' as Decimal) > 0 ? value : null;
  };

  const message = (failure: GoalPlanError): string => {
    switch (failure.kind) {
      case 'missing_target':
        return variant === 'goal' && goal === null
          ? tPlan('food.plan.generate.noGoal')
          : variant === 'goal'
            ? tPlan('food.plan.generate.goalIncomplete')
            : tPlan('food.plan.generate.needTargets');
      case 'unit_not_supported':
        return tPlan('food.plan.generate.unit');
      case 'target_conflict':
        return tPlan('food.plan.generate.conflict', { dayType: tPlan(`food.plan.generate.${failure.dayType}`) });
      case 'invalid':
        return tPlan(failure.code === 'too_few' ? 'food.plan.generate.tooFewMeals' : 'food.plan.generate.nonePlanned');
      case 'no_recipes':
        return tPlan('food.plan.generate.noRecipes');
      case 'no_recipe_for_meal': {
        const label = loaded.slots.find((slot) => slot.id === failure.mealType)?.label ?? '';
        return tPlan('food.plan.generate.noRecipeFor', { meal: label });
      }
      case 'rule_missing':
        return tPlan('food.plan.generate.ruleMissing');
    }
  };

  const generate = (): void => {
    setPreview(null);
    setError(null);
    setSaveError(null);
    const complete = WEEKDAYS.every((day) => dayTypes[day] !== undefined);
    if (!complete) return setError(tPlan('food.plan.generate.needDayTypes'));
    const types = dayTypes as PlanInput['dayTypes'];
    const planned = WEEKDAYS.flatMap((weekday) =>
      loaded.slots.flatMap((slot, meal) =>
        off.has(`${weekday} ${slot.id}`) ? [] : [{ weekday, meal, mealSlotId: slot.id }],
      ),
    );
    const base = {
      today: start,
      meals: loaded.slots.map((slot) => slot.id as string),
      recipes: loaded.slots.flatMap((slot) =>
        loaded.recipes
          .filter((recipe) => chosen.has(`${slot.id} ${recipe.id}`))
          .map((recipe) => ({ id: recipe.id, name: recipe.name, mealType: slot.id, allergens: [], dietTags: [] })),
      ),
      allergens: [],
      dietTags: [],
      places: PLAN_FAT_PLACES,
      ...(grid ? { planned: planned.map(({ weekday, meal }) => ({ weekday, meal })) } : {}),
    };
    let result: Result<DraftPlan, GoalPlanError>;
    if (variant === 'goal') {
      result = generatePlanFromGoal({ ...base, goal, dayTypes: types });
    } else {
      const energy = positive(targets.energy);
      result = generatePlan({
        ...base,
        dayTypes: types,
        targets: {
          energy: energy === null ? null : { value: energy, unit: 'kcal' },
          proteinG: positive(targets.protein),
          carbohydrateG: positive(targets.carbs),
        },
      });
    }
    if (!result.ok) return setError(message(result.error));
    const amounts: Record<string, Decimal> = {};
    for (const recipe of chosenRecipes) {
      const value = positive(portions[recipe.id] ?? '');
      if (value !== null) amounts[recipe.id] = value;
    }
    const input = draftToPlanInput(result.value, {
      mealSlotIds: loaded.slots.map((slot) => slot.id),
      portions: amounts,
      ...(grid && off.size > 0
        ? { plannedSlots: planned.map(({ weekday, mealSlotId }) => ({ weekday, mealSlotId })) }
        : {}),
    });
    if (!input.ok) return setError(tPlan('food.plan.generate.needPortions'));
    setPreview({ draft: result.value, input: input.value });
  };

  const save = async (): Promise<void> => {
    if (!preview || state === 'saving' || state === 'saved') return;
    if (!online) return setSaveError(t('error.offlineWrite'));
    const { input } = preview;
    setState('saving');
    setSaveError(null);
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_plan', 'new', input.weekStart),
      input,
      (operationId) => plans.savePlan(input, { operationId, accountId }),
    );
    if (done.ok) {
      setState('saved');
      return props.reload();
    }
    const failure = done.error;
    setState(failure.kind === 'unconfirmed' ? 'unconfirmed' : 'idle');
    if (failure.kind === 'stale_revision') {
      props.reload();
      return setSaveError(tPlan('food.plan.generate.exists'));
    }
    if (failure.kind === 'invalid' && failure.code === 'too_many') return setSaveError(t('food.limit.rows'));
    setSaveError(t(baseCommandMessage(failure) ?? 'error.generic'));
  };

  /** The portion as it will be saved. */
  const grams = (recipeId: string): string => {
    const item = preview?.input.items.find((i) => i.recipeId === recipeId);
    return item ? decimalText(item.portion) : '';
  };

  return (
    <div className="food__edit">
      {/* While a save is in flight or unconfirmed the inputs are disabled, so they do not look editable. */}
      <fieldset className="choice food__edit" disabled={held}>
        <ChoiceGroup
          legend={tPlan('food.plan.generate.week')}
          value={week}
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

        <h2>{tPlan('food.plan.generate.targets')}</h2>
        {variant === 'goal' ? (
          goal ? (
            <p>
              {tPlan('food.plan.generate.fromGoal', {
                energy: energyText(goal.energy.value, goal.energy.unit),
                protein: goal.proteinG === null ? '—' : decimalText(goal.proteinG),
                carbs: goal.carbohydrateG === null ? '—' : decimalText(goal.carbohydrateG),
              })}
            </p>
          ) : (
            <p>
              {tPlan('food.plan.generate.noGoal')}{' '}
              <a className="link" href={nav.href(nav.goals())}>
                {tPlan('food.plan.generate.goals')}
              </a>
            </p>
          )
        ) : (
          (['energy', 'protein', 'carbs'] as const).map((field) => (
            <NumberField
              key={field}
              label={tPlan(`food.plan.generate.${field}`)}
              value={targets[field]}
              onChange={(raw) => edit(() => setTargets((prev) => ({ ...prev, [field]: raw })))}
            />
          ))
        )}

        <h2>{tPlan('food.plan.generate.dayTypes')}</h2>
        {schedule === 'loading' ? <LoadingState rows={3} /> : null}
        {schedule === 'empty' ? <p>{tPlan('food.plan.training.empty')}</p> : null}
        {schedule === 'failed' ? (
          <ReadError
            text={tPlan('food.plan.training.failed')}
            onRetry={() => {
              setSchedule('loading');
              setAttempt((n) => n + 1);
            }}
          />
        ) : null}
        {WEEKDAYS.map((day) => (
          <ChoiceGroup<DayType>
            key={day}
            legend={t(WEEKDAY_KEY[day])}
            value={dayTypes[day] ?? null}
            options={DAY_TYPES.map((type) => ({ value: type, label: tPlan(`food.plan.generate.${type}`) }))}
            onChange={(type) => edit(() => setDayTypes((prev) => ({ ...prev, [day]: type })))}
          />
        ))}

        {grid ? (
          <>
            {WEEKDAYS.map((day) => (
              <fieldset key={day} className="choice">
                <legend className="field__label">{t(WEEKDAY_KEY[day])}</legend>
                {loaded.slots.map((slot) => {
                  const key = `${day} ${slot.id}`;
                  return (
                    <Checkbox
                      key={slot.id}
                      label={tPlan('food.plan.slots.cell', { day: t(WEEKDAY_KEY[day]), meal: slot.label })}
                      checked={!off.has(key)}
                      onChange={(on) =>
                        edit(() => {
                          const next = new Set(off);
                          if (on) next.delete(key);
                          else next.add(key);
                          setOff(next);
                        })
                      }
                    />
                  );
                })}
              </fieldset>
            ))}
            <Button
              variant="secondary"
              locked={state === 'saving' || state === 'unconfirmed'}
              onPress={() => edit(() => setOff(new Set()))}
            >
              {tPlan('food.plan.slots.all')}
            </Button>
          </>
        ) : null}

        {loaded.recipes.length === 0 ? <p>{tPlan('food.plan.generate.noRecipes')}</p> : null}
        {loaded.recipes.length > 0
          ? loaded.slots.map((slot) => (
              <fieldset key={slot.id} className="choice">
                <legend className="field__label">{tPlan('food.plan.generate.recipes', { meal: slot.label })}</legend>
                {loaded.recipes.map((recipe) => {
                  const key = `${slot.id} ${recipe.id}`;
                  return (
                    <Checkbox
                      key={recipe.id}
                      label={recipe.name}
                      checked={chosen.has(key)}
                      onChange={(on) =>
                        edit(() => {
                          const next = new Set(chosen);
                          if (on) next.add(key);
                          else next.delete(key);
                          setChosen(next);
                        })
                      }
                    />
                  );
                })}
              </fieldset>
            ))
          : null}
        {chosenRecipes.map((recipe) => (
          <NumberField
            key={recipe.id}
            label={tPlan('food.plan.generate.portion', { recipe: recipe.name })}
            value={portions[recipe.id] ?? ''}
            onChange={(raw) => edit(() => setPortions((prev) => ({ ...prev, [recipe.id]: raw })))}
          />
        ))}
      </fieldset>
      <p>{tPlan('food.plan.generate.unchecked')}</p>

      <p role="alert" className="field__error">
        {error ?? (exists && !saveError ? tPlan('food.plan.generate.exists') : '')}
      </p>
      <Button variant="primary" locked={exists || state === 'saving' || state === 'unconfirmed'} onPress={generate}>
        {tPlan('food.plan.generate.submit')}
      </Button>

      {preview ? (
        <section aria-label={tPlan('food.plan.generate.preview')}>
          <h2>{tPlan('food.plan.generate.preview')}</h2>
          <ul className="food__list food__plan">
            {preview.draft.days.map((day) => (
              <li key={day.date}>
                <span className="food__plan-day">
                  {tPlan('food.plan.generate.day', {
                    day: t(WEEKDAY_KEY[isoWeekday(day.date)]),
                    date: shortDate(day.date, today),
                  })}
                </span>
                <span className="food__meta">{tPlan(`food.plan.generate.${day.dayType}`)}</span>
                <span className="food__plan-meta">
                  {tPlan('food.plan.generate.dayTarget', {
                    energy: energyText(day.target.energyKcal, 'kcal'),
                    protein: decimalText(day.target.proteinG),
                    carbs: decimalText(day.target.carbohydrateG),
                    fat: decimalText(day.target.fatG),
                  })}
                </span>
                <ul className="food__plan-meals">
                  {day.meals.map((recipe, position) => (
                    <li key={position}>
                      <span className="food__meta">
                        {tPlan('food.plan.generate.meal', {
                          meal: mealName(day.mealIndexes?.[position] ?? position),
                          recipe: recipe.name,
                          grams: grams(recipe.id),
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <Button
            variant="primary"
            busy={state === 'saving'}
            locked={state === 'saved' || exists}
            onPress={() => void save()}
          >
            {tPlan('food.plan.generate.save')}
          </Button>
          <p role="alert" className="field__error">
            {saveError ?? ''}
          </p>
        </section>
      ) : null}
      <p role="status">{state === 'saved' ? tPlan('food.plan.generate.saved') : ''}</p>
      {state === 'saved' ? (
        <a className="link link--standalone" href={nav.href(planPath)}>
          {tPlan('food.plan.generate.open')}
        </a>
      ) : null}
      {guard}
    </div>
  );
}
