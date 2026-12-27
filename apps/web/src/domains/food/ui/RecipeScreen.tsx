// SCR-088 Recipe (Task 181, PT-242; F-115; drawing UI-164): the values of one portion, read from the database view
// (Question 130), the ingredient amounts and one action that logs one portion. The entry is an ordinary one for today:
// basis "one portion" with the view's values and quantity 1, so the database computes its energy as every entry's; it
// names the recipe (Task 145). A chosen number of grams is logged from the values per 100 g (ADR-052). A retry sends the held operation id and writes once (ADR-010). A recipe
// without a portions count, or whose values cannot be derived, has no values and nothing to log, and says so (audit
// N55). The recipe link (F-119) comes in as a slot (RecipeLinkScreen, Task 280). Not shown from the drawing: the example
// note.
import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { pluralText, t } from '@reps/i18n';
import { tPrep } from '@reps/i18n/food-prep';
import { tRecipe } from '@reps/i18n/food-recipe';
import { pendingKey, runWithPending } from '@reps/backend';
import { entryValue } from '@reps/app-core/recipe';
import {
  validateFoodEntryInput,
  type FoodRecipes,
  type Recipe,
  type RecipeNutrition,
  type RecipePer100g,
} from '@reps/domain-food';
import { formatAmount, formatEnergy } from '@reps/domain-food/model';
import type { FoodDay } from '@reps/domain-food/data';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import {
  BackControl,
  Button,
  Card,
  LoadingState,
  readFailureText,
  StatTile,
  useDocumentTitle,
  useLoad,
  useToast,
  ReadError,
} from '../../../ui-kit/index.ts';
import { DayTotalsLines } from './FoodDayScreen.tsx';
import { LogAmount } from './LogAmount.tsx';
import { commandMessage, decimalText, UNIT_KEY, type FoodContext } from './shared.ts';
import './food.css';

export interface RecipeScreenProps extends FoodContext {
  recipes: FoodRecipes;
  recipeId: Uuid;
  /** Shown when the recipe is not one of the owner's. */
  missing: ReactNode;
  /** The builder for this recipe (audit S31); absent while F-099 is off. */
  editHref?: string;
  /** The saved link and the way to SCR-092 (Task 280); absent while F-119 is off. */
  sourceLinks?(url: string | null): ReactNode;
  /** The step editor (Task 179); absent while F-114 is off. */
  steps?(recipe: Recipe): ReactNode;
  /** The way to SCR-100 (Task 183); absent while F-127 is off. */
  kitchenHref?: string;
}

type Loaded = {
  recipe: Recipe | null;
  nutrition: RecipeNutrition | null;
  per100g: RecipePer100g | null;
  names: ReadonlyMap<string, string>;
};

export function RecipeScreen(props: RecipeScreenProps): ReactElement {
  const { data, recipes, recipeId, accountId, today, zone, online, nav } = props;
  const read = useRecipeRead(recipes, accountId, recipeId);
  const [load, reload] = useLoad<Loaded, { readonly kind: string }>(read);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [day, setDay] = useState<FoodDay | null>(null);
  const [dayError, setDayError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const dayRead = useRef(0);
  const toast = useToast();
  const loaded = load.status === 'ready' ? load.value : null;
  const recipe = loaded?.recipe ?? null;
  useDocumentTitle(recipe?.name ?? t('nav.food'));
  // The name arrives after the screen does, so the heading takes the focus then.
  const heading = useRef<HTMLHeadingElement>(null);
  const named = recipe !== null;
  useEffect(() => {
    if (named) heading.current?.focus();
  }, [named]);

  const nutrition = loaded?.nutrition ?? null;
  const portions = nutrition?.portions ?? null;
  const unit = nutrition?.energyUnit ?? null;
  const energy = portions === null ? null : (nutrition?.energy ?? null);

  /** The day totals are read again after a log, by portion or by amount. */
  const readDay = async () => {
    const latest = ++dayRead.current;
    const read = await data.getFoodDay({ date: today, accountId });
    if (latest !== dayRead.current) return;
    setDay(read.ok ? read.value : null);
    setDayError(read.ok ? null : readFailureText(read.error));
  };

  const log = async (name: string): Promise<void> => {
    if (inFlight.current || !nutrition || energy === null || unit === null) return;
    if (!online) return setError(t('error.offlineWrite'));
    const { protein, fat, carbohydrate } = nutrition;
    const checked = validateFoodEntryInput({
      route: 'manual',
      foodName: name,
      labelEnergyValue: entryValue(energy),
      energyUnit: unit,
      basis: 'per_serving',
      preparationState: 'not_stated',
      weighedPrepared: false,
      portionQuantity: '1',
      portionMeasure: 'serving',
      journalDate: today,
      entryZone: zone,
      copiedFrom: null,
      recipeId,
      macros: {
        ...(protein === null ? {} : { proteinPerBasis: entryValue(protein) }),
        ...(fat === null ? {} : { fatPerBasis: entryValue(fat) }),
        ...(carbohydrate === null ? {} : { carbohydratePerBasis: entryValue(carbohydrate) }),
      },
    });
    if (!checked.ok) return setError(t('error.generic'));
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const input = checked.value;
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_entry', recipeId, today, 'portion'),
      input,
      (operationId) => data.saveFoodEntry(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) return setError(t(commandMessage(done.error)));
    toast.show({ tone: 'ok', text: t('food.saved') });
    await readDay();
  };

  if (loaded && !recipe) return <>{props.missing}</>;

  return (
    <div className="screen food">
      <BackControl label={t('action.back')} onPress={() => nav.back(nav.day(today))} />
      {/* Loading and error have a heading too; the recipe's own replaces it and takes the focus. */}
      {recipe ? null : (
        <h1 key="wait" tabIndex={-1} className="visually-hidden">
          {t('nav.food')}
        </h1>
      )}
      {load.status === 'loading' ? <LoadingState rows={4} /> : null}
      {load.status === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {recipe && loaded ? (
        <>
          <h1 key="named" ref={heading} tabIndex={-1} className="screen__title">
            {recipe.name}
          </h1>
          {portions !== null ? (
            <p>{pluralText(tRecipe('food.recipe.perPortion.intro', { n: String(portions) }), portions)}</p>
          ) : null}
          {energy !== null && unit !== null && nutrition ? (
            <Card title={tRecipe('food.recipe.perPortion.title')}>
              <div className="food__portion">
                <StatTile label={t(UNIT_KEY[unit])} value={formatEnergy(energy)} />
                {(['protein', 'carbohydrate', 'fat'] as const).map((macro) => {
                  const value = nutrition[macro];
                  // A macro one ingredient lacks is left out, never 0 (BR-008).
                  return value === null ? null : (
                    <StatTile
                      key={macro}
                      label={tRecipe(`food.recipe.perPortion.${macro}`)}
                      value={formatAmount(value)}
                    />
                  );
                })}
              </div>
            </Card>
          ) : (
            <p>{tRecipe('food.recipe.perPortion.none')}</p>
          )}
          <Card title={tRecipe('food.recipe.ingredients')}>
            <ul className="food__list">
              {/* A copied library recipe has its lines as text only (C-FO-101). */}
              {recipe.ingredients.length === 0
                ? recipe.copiedLines?.map((text, index) => (
                    <li key={index} className="food__entry">
                      <span className="food__entry-text">{text}</span>
                    </li>
                  ))
                : null}
              {recipe.ingredients.map((line, index) => (
                <li key={index} className="food__entry">
                  <span className="food__entry-text">{loaded.names.get(line.foodId) ?? t('food.entry.unnamed')}</span>
                  <span className="food__meta">
                    {decimalText(line.grams)} {t('food.measure.g')}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          {recipe.ingredients.length > 0 && recipe.copiedLines?.length ? (
            <Card title={tRecipe('food.recipe.copiedLines')}>
              <ul className="food__list">
                {recipe.copiedLines.map((text, index) => (
                  <li key={index} className="food__entry">
                    <span className="food__entry-text">{text}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {props.kitchenHref ? (
            <a className="link link--standalone" href={props.kitchenHref}>
              {tPrep('food.kitchen.open')}
            </a>
          ) : null}
          {props.steps?.(recipe)}
          <p role="alert" className="field__error">
            {error ?? ''}
          </p>
          {day ? <DayTotalsLines totals={day.totals} /> : null}
          {dayError ? <ReadError text={dayError} onRetry={() => void readDay()} /> : null}
          {energy !== null ? (
            <Button variant="primary" busy={busy} onPress={() => void log(recipe.name)}>
              {tRecipe('food.recipe.perPortion.log')}
            </Button>
          ) : null}
          {/* The link form saves the recipe whole, which needs ingredient rows; a saved link is shown either way. */}
          {recipe.ingredients.length > 0 || recipe.sourceUrl ? props.sourceLinks?.(recipe.sourceUrl) : null}
          {props.editHref ? (
            <a className="link link--standalone" href={props.editHref}>
              {tRecipe('food.recipe.edit')}
            </a>
          ) : null}
          {loaded.per100g ? (
            <LogAmount
              sourceId={recipe.id}
              onLogged={() => void readDay()}
              ctx={props}
              source={{
                recipeId: recipe.id,
                foodName: recipe.name,
                basis: 'per_100_g',
                energyUnit: loaded.per100g.energyUnit,
                labelEnergyValue: loaded.per100g.energy,
                macros: {
                  ...(loaded.per100g.protein === null ? {} : { proteinPerBasis: loaded.per100g.protein }),
                  ...(loaded.per100g.fat === null ? {} : { fatPerBasis: loaded.per100g.fat }),
                  ...(loaded.per100g.carbohydrate === null
                    ? {}
                    : { carbohydratePerBasis: loaded.per100g.carbohydrate }),
                },
              }}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/** The recipe, its per-portion row and the ingredient names in one read (stable per recipe, for `useLoad`). */
function useRecipeRead(recipes: FoodRecipes, accountId: RecipeScreenProps['accountId'], recipeId: Uuid) {
  return useCallback(async () => {
    const [listed, nutrition, per100g, names] = await Promise.all([
      recipes.listRecipes({ accountId }),
      recipes.getNutrition({ accountId, recipeId }),
      recipes.getPer100g({ accountId, recipeId }),
      recipes.listIngredientNames({ accountId }),
    ]);
    if (!listed.ok) return listed;
    if (!nutrition.ok) return nutrition;
    if (!per100g.ok) return per100g;
    if (!names.ok) return names;
    return ok<Loaded>({
      recipe: listed.value.find((recipe) => recipe.id === recipeId) ?? null,
      nutrition: nutrition.value,
      per100g: per100g.value,
      names: new Map(names.value.map((food) => [food.id as string, food.name])),
    });
  }, [recipes, accountId, recipeId]);
}
