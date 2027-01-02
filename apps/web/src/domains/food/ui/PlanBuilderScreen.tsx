// The plan generator screen (Tasks 318, 320, 322): targets, day types, meals and recipes in; a draft week shown; saved
// only on the confirm button (C-FO-81, source `generator`) with the held operation id (ADR-010). One screen, three
// entries: from the goal (F-129), from the meal grid (SCR-085, F-112) and from the training week (SCR-083, F-110).
// Nothing is derived that no rule gives: a meal of the day is a meal slot and the client says which recipes go to it. A
// recipe's portion is scaled by the owner's rule (Question 888); only one without calories per serving is typed. Stored recipes carry no allergens or diet tags, so none is filtered, and the screen says so.
import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import { pendingKey, runWithPending } from '@reps/backend';
import { tB3 } from '@reps/i18n/goalready-b3';
import type { DayType, DraftPlan, FoodGoal, FoodRecipes, MealPlanInput, RecipeSummary } from '@reps/domain-food';
import { resolveGoal, weekStartOf } from '@reps/domain-food/model';
import {
  buildPlanDraft,
  chosenRecipes,
  PLAN_TITLE_KEY,
  PLAN_WEEKDAYS,
  typedPortionRecipes,
  type TrainingWeek,
} from '@reps/app-core/plan';
import { inputText } from '@reps/shared/decimal';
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
import { usePlanWeeks, type PlanAdapters, type PlanData, type PlanWeeks } from './plan-week.ts';
import { baseCommandMessage, decimalText, energyText, shortDate, WEEKDAY_KEY, type FoodContext } from './shared.ts';
import './food.css';

export type { TrainingWeek };

export interface PlanBuilderScreenProps extends FoodContext, PlanAdapters {
  recipes: Pick<FoodRecipes, 'listRecipes' | 'listSummaries'>;
  /** `goal`: the targets are the goal's and are not edited; `training`: the day types come from the schedule. */
  variant: 'goal' | 'slots' | 'training';
  /** The weekday by meal grid, passed only while F-112 is enabled. */
  grid: boolean;
  /** SCR-082. */
  planPath: string;
  /** Where to get a first recipe (list rows), shown while there is none. */
  recipeLinks?: ReactNode;
  /** The day types of the training week that starts on this Monday (composed in src/app). Must be stable. */
  readTrainingWeek?: (weekStart: CivilDate) => Promise<Result<TrainingWeek, { readonly kind: string }>>;
}

const DAY_TYPES: ReadonlyArray<DayType> = ['hard', 'easy', 'rest'];

export function PlanBuilderScreen(props: PlanBuilderScreenProps): ReactElement {
  const { nav, planPath, variant } = props;
  const weeks = usePlanWeeks(props, props.accountId);
  const title = tPlan(PLAN_TITLE_KEY[variant]);
  useDocumentTitle(title);

  return (
    <div className="screen food">
      <BackControl label={t('action.back')} onPress={() => nav.back(planPath)} />
      <h1 tabIndex={-1} className="screen__title">
        {title}
      </h1>
      {variant === 'slots' ? <p>{tPlan('food.plan.slots.intro')}</p> : null}
      {variant === 'training' ? <p>{tPlan('food.plan.training.intro')}</p> : null}
      <PlanBuilderForm {...props} weeks={weeks} />
    </div>
  );
}

/** The generator form with its reads. SCR-082 draws it inside "Plan nou" (`inline`) over the weeks it already read. */
export function PlanBuilderForm(props: PlanBuilderScreenProps & { weeks: PlanWeeks; inline?: boolean }): ReactElement {
  const { accountId, today, data, weeks } = props;
  const readGoals = useCallback(() => data.getGoals(), [data]);
  const [goals, reloadGoals] = useLoad<FoodGoal[], { readonly kind: string }>(readGoals);
  const readSummaries = useCallback(() => props.recipes.listSummaries({ accountId }), [props.recipes, accountId]);
  const [summaries, reloadSummaries] = useLoad<RecipeSummary[], { readonly kind: string }>(readSummaries);
  const loaded = weeks.load.status === 'ready' ? weeks.load.value : null;

  return (
    <>
      {weeks.load.status === 'loading' || goals.status === 'loading' || summaries.status === 'loading' ? (
        <LoadingState rows={props.inline ? 3 : 7} />
      ) : null}
      {weeks.load.status === 'error' ? (
        <ReadError text={readFailureText(weeks.load.error)} onRetry={weeks.reload} />
      ) : null}
      {goals.status === 'error' ? <ReadError text={readFailureText(goals.error)} onRetry={reloadGoals} /> : null}
      {summaries.status === 'error' ? (
        <ReadError text={readFailureText(summaries.error)} onRetry={reloadSummaries} />
      ) : null}
      {loaded && loaded.recipes.length === 0 ? (
        // No week can be generated without a recipe, so the long form is not drawn.
        <>
          <p>{tPlan('food.plan.generate.noRecipes')}</p>
          {props.recipeLinks}
        </>
      ) : loaded && goals.status === 'ready' && summaries.status === 'ready' ? (
        <Builder
          {...props}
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

type Preview = { draft: DraftPlan; input: MealPlanInput };

function Builder(
  props: PlanBuilderScreenProps & {
    inline?: boolean;
    loaded: PlanData;
    summaries: ReadonlyMap<RecipeSummary['recipeId'], RecipeSummary>;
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

  const previewHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (preview) previewHeading.current?.focus();
  }, [preview]);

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
  const recipesChosen = chosenRecipes(loaded.recipes, loaded.slots, chosen);

  const generate = (): void => {
    setPreview(null);
    setError(null);
    setSaveError(null);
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
    setPreview(built.value);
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
    // An offline retry sent nothing, so an earlier unconfirmed save stays unconfirmed and the inputs stay held.
    const stillUnconfirmed = failure.kind === 'unconfirmed' || (state === 'unconfirmed' && failure.kind === 'offline');
    setState(stillUnconfirmed ? 'unconfirmed' : 'idle');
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
        <div className={props.inline ? 'food__edit' : 'card'}>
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

          {props.inline && variant !== 'goal' ? null : <h2>{tPlan('food.plan.generate.targets')}</h2>}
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
            <div className="food__targets">
              {(['energy', 'protein', 'carbs'] as const).map((field) => (
                <NumberField
                  key={field}
                  label={tPlan(`food.plan.generate.${field}`)}
                  value={targets[field]}
                  onChange={(raw) => edit(() => setTargets((prev) => ({ ...prev, [field]: raw })))}
                />
              ))}
            </div>
          )}
        </div>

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
        {PLAN_WEEKDAYS.map((day) => {
          const type = dayTypes[day];
          return (
            <details key={day} className="card card--compact food__disclosure">
              <summary>
                {t(WEEKDAY_KEY[day])}
                {type ? ` · ${tPlan(`food.plan.generate.${type}`)}` : ''}
              </summary>
              <ChoiceGroup<DayType>
                legend={t(WEEKDAY_KEY[day])}
                value={type ?? null}
                options={DAY_TYPES.map((value) => ({ value, label: tPlan(`food.plan.generate.${value}`) }))}
                onChange={(value) => edit(() => setDayTypes((prev) => ({ ...prev, [day]: value })))}
              />
              {grid ? (
                <fieldset className="choice">
                  <legend className="visually-hidden">{t(WEEKDAY_KEY[day])}</legend>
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
              ) : null}
            </details>
          );
        })}
        {grid ? (
          <Button
            variant="secondary"
            locked={state === 'saving' || state === 'unconfirmed'}
            onPress={() => edit(() => setOff(new Set()))}
          >
            {tPlan('food.plan.slots.all')}
          </Button>
        ) : null}

        {loaded.slots.map((slot) => (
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
        ))}
        {typedPortionRecipes(recipesChosen, props.summaries).map((recipe) => (
          <NumberField
            key={recipe.id}
            label={tPlan('food.plan.generate.portion', { recipe: recipe.name })}
            value={portions[recipe.id] ?? ''}
            onChange={(raw) => edit(() => setPortions((prev) => ({ ...prev, [recipe.id]: raw })))}
          />
        ))}
      </fieldset>
      <p>{tB3('food.plan.generate.scaled')}</p>

      <p role="alert" className="field__error">
        {error ?? (exists && !saveError && !props.inline ? tPlan('food.plan.generate.exists') : '')}
      </p>
      {/* On the plan screen a stored plan is the usual case, so it is told without an alert. */}
      {props.inline && exists && !error && !saveError ? (
        <p className="food__meta">{tPlan('food.plan.generate.exists')}</p>
      ) : null}
      <Button
        variant={preview ? 'secondary' : 'primary'}
        locked={exists || state === 'saving' || state === 'unconfirmed'}
        onPress={generate}
      >
        {tPlan('food.plan.generate.submit')}
      </Button>

      {preview ? (
        <section className="food__edit" aria-label={tPlan('food.plan.generate.preview')}>
          <h2 ref={previewHeading} tabIndex={-1}>
            {tPlan('food.plan.generate.preview')}
          </h2>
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
      {state === 'saved' && !props.inline ? (
        <a className="link link--standalone" href={nav.href(planPath)}>
          {tPlan('food.plan.generate.open')}
        </a>
      ) : null}
      {guard}
    </div>
  );
}
