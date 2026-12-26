// The recipe builder (audit S31, F-099; contract C-FO-65; drawings UI-193..UI-195): a new recipe, or the whole
// replacement of one, from the client's own foods per 100 g, the cooked weight and an optional portions count. The model
// checks the values (QG-15) and nothing is clamped. The save holds one operation id: a retry after an unconfirmed answer
// resends the same id and payload (ADR-010). Out: deleting a recipe (there is no command for it). Text via t() (QG-07).
import { useCallback, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { tRecipe, type FoodRecipeKey } from '@reps/i18n/food-recipe';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import type {
  CostLevel,
  FoodPersonalFoods,
  FoodRecipes,
  PersonalFood,
  Recipe,
  RecipeError,
  RecipeInput,
} from '@reps/domain-food';
import {
  parseIngredientLines,
  recipeTotals,
  roundOnce,
  validateRecipe,
  type RecipeProblem,
} from '@reps/domain-food/model';
import { tLines } from '@reps/i18n/food-lines';
import { inputText, parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import {
  BottomSheet,
  Button,
  focusFirstInvalid,
  LoadingState,
  NumberField,
  readFailureText,
  TextField,
  useDocumentTitle,
  useLeaveGuard,
  useLoad,
  useToast,
  useFocusAfterRemoval,
  useFocusRefusal,
  ReadError,
} from '../../../ui-kit/index.ts';
import { DiscardDialog } from './DiscardDialog.tsx';
import { IngredientLines, type PendingLine } from './IngredientLines.tsx';
import { baseCommandMessage, decimalText, energyText, type FoodContext } from './shared.ts';
import './food.css';

export interface RecipeBuilderScreenProps extends FoodContext {
  recipes: FoodRecipes;
  personalFoods: Pick<FoodPersonalFoods, 'listPersonalFoods'>;
  /** The recipe replaced; null for a new one. */
  recipeId: Uuid | null;
  /** Called once the recipe is stored. */
  onSaved(): void;
  /** Shown when the recipe is not one of the owner's. */
  missing: ReactNode;
}

/** `text`: the ingredient line the client confirmed, where the row came from one. */
type Line = { foodId: Uuid; grams: string; text?: string };
type Draft = {
  name: string;
  weight: string;
  portions: string;
  cookMinutes: string;
  costLevel: CostLevel | '';
  lines: Line[];
  typed: string;
  pending: PendingLine[];
};
type Errors = Partial<
  Record<'name' | 'ingredients' | 'weight' | 'portions' | 'cookMinutes', FoodRecipeKey | MessageKey>
>;

type Loaded = {
  foods: PersonalFood[];
  names: ReadonlyMap<string, string>;
  recipe: Recipe | null;
  portions: number | null;
};

const PORTIONS = /^[1-9]\d{0,8}$/;
const WHOLE_MINUTES = /^\d{1,9}$/;
const COST_LEVELS: ReadonlyArray<CostLevel> = ['cheap', 'medium', 'expensive'];

export function RecipeBuilderScreen(props: RecipeBuilderScreenProps): ReactElement {
  // Dropping the typed values after a conflict starts the builder again from a fresh read.
  const [attempt, setAttempt] = useState(0);
  return <Builder key={attempt} {...props} onDrop={() => setAttempt((n) => n + 1)} />;
}

function Builder(props: RecipeBuilderScreenProps & { onDrop(): void }): ReactElement {
  const { recipes, personalFoods, recipeId, accountId, missing } = props;
  const read = useCallback(async () => {
    const [foods, names] = await Promise.all([
      personalFoods.listPersonalFoods({ accountId }),
      recipes.listIngredientNames({ accountId }),
    ]);
    if (!foods.ok) return err(foods.error);
    if (!names.ok) return err(names.error);
    const base = { foods: foods.value, names: new Map(names.value.map((f) => [f.id as string, f.name])) };
    if (recipeId === null) return ok({ ...base, recipe: null, portions: null });
    const [list, nutrition] = await Promise.all([
      recipes.listRecipes({ accountId }),
      recipes.getNutrition({ accountId, recipeId }),
    ]);
    if (!list.ok) return err(list.error);
    if (!nutrition.ok) return err(nutrition.error);
    const recipe = list.value.find((r) => r.id === recipeId) ?? null;
    return ok({ ...base, recipe, portions: nutrition.value?.portions ?? null });
  }, [recipes, personalFoods, accountId, recipeId]);
  const [load, reload] = useLoad<Loaded, { readonly kind: string }>(read);
  const title = tRecipe(recipeId === null ? 'food.recipe.new' : 'food.recipe.edit');
  useDocumentTitle(title);

  return (
    <div className="screen food">
      <h1 tabIndex={-1} className="screen__title">
        {title}
      </h1>
      {load.status === 'loading' ? <LoadingState rows={4} /> : null}
      {load.status === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {load.status !== 'ready' ? null : recipeId !== null && !load.value.recipe ? (
        missing
      ) : (
        <Form {...props} loaded={load.value} />
      )}
    </div>
  );
}

const draftOf = ({ recipe, portions }: Loaded): Draft => ({
  name: recipe?.name ?? '',
  weight: recipe ? inputText(recipe.batchWeightGrams) : '',
  portions: portions === null ? '' : String(portions),
  cookMinutes: recipe?.cookMinutes == null ? '' : String(recipe.cookMinutes),
  costLevel: recipe?.costLevel ?? '',
  lines:
    recipe?.ingredients.map((l, at) => {
      // Stored texts belong to rows only when there is one per ingredient.
      const text =
        recipe.ingredientLines?.length === recipe.ingredients.length ? recipe.ingredientLines[at] : undefined;
      return { foodId: l.foodId, grams: inputText(l.grams), ...(text === undefined ? {} : { text }) };
    }) ?? [],
  typed: '',
  pending: [],
});

function Form(props: RecipeBuilderScreenProps & { loaded: Loaded; onDrop(): void }): ReactElement {
  const { recipes, accountId, zone, online, loaded, onSaved } = props;
  // Read once: a focus refetch never overwrites what is being typed.
  const [start] = useState(() => {
    const stored = loaded.recipe?.ingredientLines;
    return {
      draft: draftOf(loaded),
      revision: loaded.recipe?.revision ?? null,
      staleLines: stored != null && stored.length !== loaded.recipe?.ingredients.length,
    };
  });
  const [draft, setDraft] = useState<Draft>(start.draft);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [picking, setPicking] = useState(false);
  const [stale, setStale] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  // A refused submit moves focus to the first field marked invalid.
  useEffect(() => focusFirstInvalid(formRef.current), [errors]);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const inFlight = useRef(false);
  const held = useRef<RecipeInput | null>(null);
  const [saved, setSaved] = useState(false);
  const toast = useToast();
  const watchRemoval = useFocusAfterRemoval();
  const linesHeading = useRef<HTMLHeadingElement>(null);
  const foods = new Map(loaded.foods.map((f) => [f.id as string, f]));

  const dirty = !saved && JSON.stringify(draft) !== JSON.stringify(start.draft);
  useLeaveGuard(dirty, (proceed) => setLeaving(() => proceed));

  // Left after the render that clears the leave guard above.
  const leave = useRef(onSaved);
  useEffect(() => {
    leave.current = onSaved;
  });
  useEffect(() => {
    if (saved) leave.current();
  }, [saved]);

  const update = (next: Partial<Draft>): void => {
    if (unconfirmed) return; // the values stay as sent until the answer is known
    setFailure(null);
    setErrors({});
    setDraft((d) => ({ ...d, ...next }));
  };

  const send = async (input: RecipeInput): Promise<void> => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailure(null);
    const key = pendingKey(accountId, 'food_save_recipe', input.recipeId ?? 'new');
    const done = await runWithPending(key, input, (operationId) =>
      recipes.saveRecipe(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      if (done.error.kind === 'unconfirmed') {
        setUnconfirmed(true); // Retry resends the same id and payload
        return setFailure(t('food.form.unconfirmed'));
      }
      // A retry refused offline sent nothing: the first send is still unanswered, so its input stays held.
      if (done.error.kind !== 'offline' || !unconfirmed) {
        held.current = null;
        setUnconfirmed(false);
      }
      setStale(done.error.kind === 'stale_revision');
      return setFailure(t(failMessage(done.error)));
    }
    setSaved(true);
    toast.show({ tone: 'ok', text: tRecipe('food.recipe.builder.saved') });
  };

  const rowKey = useRef(0);
  const perPortion = __INGREDIENT_BUILDER__ ? portionEnergy(draft, foods) : null;

  const propose = (): void => {
    const own = loaded.foods.filter((f) => f.basis === 'per_100_g');
    const rows = parseIngredientLines(draft.typed, own).map((row) => ({
      key: ++rowKey.current,
      text: row.text,
      foodId: row.foodId ?? '',
      grams: row.grams === null ? '' : inputText(row.grams),
    }));
    update({ typed: '', pending: [...draft.pending, ...rows] });
  };

  // Dictated text joins what is in the field now, not what was there when listening began.
  const dictated = (text: string): void => {
    if (!unconfirmed) setDraft((d) => ({ ...d, typed: d.typed === '' ? text : `${d.typed}\n${text}` }));
  };

  // The stored texts follow the rows; a row added by hand is written the same way.
  const ingredientLines = (): { ingredientLines?: string[] | null } => {
    if (!__INGREDIENT_BUILDER__) return {};
    if (draft.lines.some((l) => l.text !== undefined)) {
      return {
        ingredientLines: draft.lines.map(
          (l) => l.text ?? `${l.grams} ${t('food.measure.g')} ${loaded.names.get(l.foodId) ?? ''}`.trim(),
        ),
      };
    }
    if (start.draft.lines.some((l) => l.text !== undefined)) return { ingredientLines: null };
    // Stored texts that did not match the ingredients were not loaded: once the rows change they are cleared.
    return start.staleLines && JSON.stringify(draft.lines) !== JSON.stringify(start.draft.lines)
      ? { ingredientLines: null }
      : {};
  };

  const submit = (): void => {
    if (unconfirmed && held.current) return void send(held.current);
    const checked = validateRecipe({ name: draft.name, batchWeightGrams: draft.weight, ingredients: draft.lines });
    const found: Errors = checked.ok ? {} : problemTexts(checked.error);
    const portions = draft.portions.trim();
    if (portions !== '' && !PORTIONS.test(portions)) found.portions = 'food.recipe.builder.portionsWhole';
    const minutes = draft.cookMinutes.trim();
    if (minutes !== '' && !WHOLE_MINUTES.test(minutes)) found.cookMinutes = 'food.recipe.builder.cookMinutesWhole';
    const waiting = draft.pending.length > 0 || draft.typed.trim() !== '';
    if (waiting) found.ingredients = 'food.recipe.builder.linesPending';
    if (!checked.ok || waiting || found.portions || found.cookMinutes) return setErrors(found);
    const totals = recipeTotals(
      checked.value.ingredients.flatMap(({ foodId, grams }) => {
        const food = foods.get(foodId);
        return food ? [{ food, grams }] : [];
      }),
    );
    if (!totals.ok && totals.error.field === 'energyUnit') {
      return setErrors({ ingredients: 'food.recipe.builder.oneUnit' });
    }
    setErrors({});
    if (!online) return setFailure(t('error.offlineWrite'));
    const values = {
      ...checked.value,
      portions: portions === '' ? null : Number(portions),
      ...ingredientLines(),
      // A replace keeps a left-out field, so an emptied one that was stored is sent as null.
      ...(minutes !== '' || start.draft.cookMinutes !== ''
        ? { cookMinutes: minutes === '' ? null : Number(minutes) }
        : {}),
      ...(draft.costLevel !== '' || start.draft.costLevel !== '' ? { costLevel: draft.costLevel || null } : {}),
    };
    held.current =
      props.recipeId === null || start.revision === null
        ? { ...values, entryZone: zone }
        : { ...values, recipeId: props.recipeId, baseRevision: start.revision };
    void send(held.current);
  };

  const text = (key: FoodRecipeKey | MessageKey | undefined): string | undefined =>
    key === undefined
      ? undefined
      : key.startsWith('food.recipe.')
        ? tRecipe(key as 'food.recipe.new')
        : t(key as MessageKey);
  const withError = (key: FoodRecipeKey | MessageKey | undefined): { error?: string } => {
    const error = text(key);
    return error === undefined ? {} : { error };
  };

  return (
    <>
      <form
        ref={formRef}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <fieldset disabled={unconfirmed} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <TextField
            id="recipe-name"
            label={tRecipe('food.recipe.builder.name')}
            value={draft.name}
            onChange={(name) => update({ name })}
            {...withError(errors.name)}
          />
          <section aria-labelledby="recipe-lines">
            <h2 ref={linesHeading} id="recipe-lines" tabIndex={-1}>
              {tRecipe('food.recipe.ingredients')}
            </h2>
            <ul className="food__list">
              {draft.lines.map((line, index) => {
                const food = foods.get(line.foodId);
                const name = loaded.names.get(line.foodId) ?? food?.name ?? t('food.entry.unnamed');
                return (
                  <li key={index} className="food__entry">
                    <span className="food__entry-text">{name}</span>
                    <span className="food__meta">{lineText(food, line.grams)}</span>
                    <Button
                      variant="text"
                      icon="close"
                      accessibleName={t('a11y.itemAction', { action: t('action.delete'), item: name })}
                      onPress={() => {
                        // Rows are keyed by position, so only the last one leaves the page.
                        watchRemoval(document.activeElement?.closest('li') ?? null, () => linesHeading.current);
                        update({ lines: draft.lines.filter((_, at) => at !== index) });
                      }}
                    >
                      {''}
                    </Button>
                  </li>
                );
              })}
            </ul>
            {errors.ingredients ? (
              <p role="alert" className="field__error">
                {text(errors.ingredients)}
              </p>
            ) : null}
            <Button variant="secondary" onPress={() => setPicking(true)}>
              {tRecipe('food.recipe.builder.addIngredient')}
            </Button>
            {__INGREDIENT_BUILDER__ ? (
              <IngredientLines
                typed={draft.typed}
                pending={draft.pending}
                foods={loaded.foods.filter((f) => f.basis === 'per_100_g')}
                onTyped={(typed) => update({ typed })}
                onDictated={dictated}
                onPropose={propose}
                onRow={(row) => update({ pending: draft.pending.map((r) => (r.key === row.key ? row : r)) })}
                onConfirm={(row, foodId) =>
                  update({
                    lines: [...draft.lines, { foodId, grams: row.grams.trim(), text: row.text }],
                    pending: draft.pending.filter((r) => r.key !== row.key),
                  })
                }
                onDiscard={(key) => update({ pending: draft.pending.filter((r) => r.key !== key) })}
              />
            ) : null}
          </section>
          <NumberField
            id="recipe-weight"
            label={tRecipe('food.recipe.builder.weight')}
            unitSuffix={t('food.measure.g')}
            value={draft.weight}
            onChange={(weight) => update({ weight })}
            {...withError(errors.weight)}
          />
          <NumberField
            id="recipe-portions"
            label={tRecipe('food.recipe.builder.portions')}
            integer
            value={draft.portions}
            onChange={(portions) => update({ portions })}
            {...withError(errors.portions)}
          />
          <NumberField
            id="recipe-cook-minutes"
            label={tRecipe('food.recipe.builder.cookMinutes')}
            integer
            value={draft.cookMinutes}
            onChange={(cookMinutes) => update({ cookMinutes })}
            {...withError(errors.cookMinutes)}
          />
          <label className="field">
            <span className="field__label">{tRecipe('food.recipe.builder.cost')}</span>
            <select
              value={draft.costLevel}
              onChange={(event) => update({ costLevel: event.target.value as CostLevel | '' })}
            >
              <option value="">{tRecipe('food.recipe.builder.noCost')}</option>
              {COST_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {t(`food.ideas.cost.${level}`)}
                </option>
              ))}
            </select>
          </label>
          {perPortion ? <p>{tLines('food.recipe.lines.perPortion', { energy: perPortion })}</p> : null}
        </fieldset>
        {failure ? (
          <p role="alert" className="field__error">
            {failure}
          </p>
        ) : null}
        {stale ? (
          <Button variant="secondary" onPress={props.onDrop}>
            {t('conflict.drop')}
          </Button>
        ) : null}
        <Button variant="primary" type="submit" busy={busy}>
          {unconfirmed ? t('action.retry') : tRecipe('food.recipe.builder.save')}
        </Button>
      </form>
      {/* Outside the form: Enter in a sheet field must not save the recipe. */}
      <IngredientSheet
        open={picking}
        foods={loaded.foods.filter((f) => f.basis === 'per_100_g')}
        onClose={() => setPicking(false)}
        onAdd={(line) => {
          setPicking(false);
          update({ lines: [...draft.lines, line] });
        }}
      />
      <DiscardDialog open={leaving !== null} onKeep={() => setLeaving(null)} onDiscard={() => leaving?.()} />
    </>
  );
}

/** The energy of one portion of the confirmed rows: the batch total over the portions, rounded once (BR-006). */
function portionEnergy(draft: Draft, foods: ReadonlyMap<string, PersonalFood>): string | null {
  const portions = draft.portions.trim();
  if (!PORTIONS.test(portions)) return null;
  const lines = draft.lines.flatMap((line) => {
    const food = foods.get(line.foodId);
    const grams = parseDecimalRo(line.grams);
    return food && grams.ok ? [{ food, grams: grams.value }] : [];
  });
  if (lines.length !== draft.lines.length) return null;
  const totals = recipeTotals(lines);
  if (!totals.ok) return null;
  const { energyValue, energyUnit } = totals.value;
  const energy = roundOnce({ numerator: energyValue, denominator: portions as Decimal }, 0);
  return energyText(energy, energyUnit);
}

/** "300 g · 330 kcal": the amount as typed, and the energy of it where the food is known. */
function lineText(food: PersonalFood | undefined, typed: string): string {
  const grams = parseDecimalRo(typed);
  if (!grams.ok) return `${typed} ${t('food.measure.g')}`;
  const amount = `${decimalText(grams.value)} ${t('food.measure.g')}`;
  const totals = food ? recipeTotals([{ food, grams: grams.value }]) : null;
  if (!totals?.ok) return amount;
  const energy = roundOnce({ numerator: totals.value.energyValue, denominator: '1' as Decimal }, 0);
  return `${amount} · ${energyText(energy, totals.value.energyUnit)}`;
}

function problemTexts(problems: readonly RecipeProblem[]): Errors {
  const errors: Errors = {};
  for (const { field } of problems) {
    if (field === 'name') errors.name = 'food.recipe.builder.nameRequired';
    if (field === 'batchWeightGrams') errors.weight = 'food.recipe.builder.weightPositive';
    if (field === 'ingredients') errors.ingredients = 'food.recipe.builder.ingredientsRequired';
  }
  return errors;
}

function failMessage(error: CommandError<RecipeError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  if (error.kind === 'stale_revision') return 'conflict.title';
  if (error.kind === 'invalid' && 'code' in error && error.code === 'too_many') return 'food.limit.rows';
  return error.kind === 'invalid' ? 'food.personal.invalid' : 'error.generic';
}

/** UI-194: one of the own foods per 100 g and its grams. */
function IngredientSheet(props: {
  open: boolean;
  foods: PersonalFood[];
  onClose(): void;
  onAdd(line: Line): void;
}): ReactElement {
  const [foodId, setFoodId] = useState('');
  const [grams, setGrams] = useState('');
  const [errors, setErrors] = useState<{ food?: string; grams?: string }>({});
  const [box, refused] = useFocusRefusal<HTMLDivElement>();
  const foodErrorId = useId();
  const close = () => {
    setFoodId('');
    setGrams('');
    setErrors({});
  };
  const add = (): void => {
    const food = props.foods.find((f) => f.id === foodId);
    const parsed = parseDecimalRo(grams);
    const positive = parsed.ok && parsed.value !== '0' && !parsed.value.startsWith('-');
    if (!food || !positive) {
      setErrors({
        ...(food ? {} : { food: tRecipe('food.recipe.builder.chooseFood') }),
        ...(positive ? {} : { grams: tRecipe('food.recipe.builder.weightPositive') }),
      });
      return refused();
    }
    close();
    props.onAdd({ foodId: food.id, grams: grams.trim() });
  };
  return (
    <BottomSheet
      open={props.open}
      title={tRecipe('food.recipe.builder.addIngredient')}
      onClose={() => {
        close();
        props.onClose();
      }}
    >
      {props.foods.length === 0 ? (
        <p>{t('food.personal.empty')}</p>
      ) : (
        <div ref={box}>
          <label className="field">
            <span className="field__label">{tRecipe('food.recipe.builder.food')}</span>
            <select
              value={foodId}
              onChange={(event) => setFoodId(event.target.value)}
              {...(errors.food ? { 'aria-invalid': true, 'aria-describedby': foodErrorId } : {})}
            >
              <option value="">{tRecipe('food.recipe.builder.chooseFood')}</option>
              {props.foods.map((food) => (
                <option key={food.id} value={food.id}>
                  {food.name}
                </option>
              ))}
            </select>
          </label>
          {errors.food ? (
            <p id={foodErrorId} role="alert" className="field__error">
              {errors.food}
            </p>
          ) : null}
          <NumberField
            id="recipe-grams"
            label={tRecipe('food.recipe.builder.grams')}
            unitSuffix={t('food.measure.g')}
            value={grams}
            onChange={setGrams}
            {...(errors.grams ? { error: errors.grams } : {})}
          />
        </div>
      )}
      <p>{tRecipe('food.recipe.builder.hint')}</p>
      {props.foods.length > 0 ? (
        <Button variant="primary" onPress={add}>
          {tRecipe('food.recipe.builder.add')}
        </Button>
      ) : null}
      <Button
        variant="text"
        onPress={() => {
          close();
          props.onClose();
        }}
      >
        {tRecipe('food.recipe.builder.cancel')}
      </Button>
    </BottomSheet>
  );
}
