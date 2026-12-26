// The recipe builder (web: food/ui/RecipeBuilderScreen.tsx; F-099, C-FO-65, drawings UI-193..UI-195): a new recipe, or the
// whole replacement of one, from the own foods per 100 g, the cooked weight and an optional portions count. The model
// checks the values (QG-15). One held operation id per save: a retry after an unconfirmed answer resends the same id and
// payload (ADR-010).
import { t, type MessageKey } from '@reps/i18n';
import {
  RECIPE_COOK_MINUTES,
  RECIPE_COST_LEVELS,
  RECIPE_PORTIONS,
  recipeDraftOf,
  recipeExtraFields,
  recipeFailMessage,
  recipeLineText,
  recipePortionEnergy,
  recipeProblemTexts,
  recipeText,
  storedLinesStale,
  type RecipeDraft as Draft,
  type RecipeDraftLine as Line,
  type RecipeFormErrors,
} from '@reps/app-core/recipe';
import { tLines } from '@reps/i18n/food-lines';
import { tRecipe, type FoodRecipeKey } from '@reps/i18n/food-recipe';
import {
  foodPersonalFoods,
  foodRecipes,
  parseIngredientLines,
  recipeTotals,
  validateRecipe,
  type PersonalFood,
  type Recipe,
  type RecipeInput,
} from '@reps/domain-food';
import { inputText, parseDecimalRo } from '@reps/shared/decimal';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { IanaZone } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  BottomSheet,
  Button,
  ChoiceGroup,
  ErrorCaption,
  ListRow,
  Screen,
  StatusBanner,
  TextField,
} from '@reps/ui-native';
import { useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { confirmDiscard } from '../confirm-discard.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { IngredientLines } from './IngredientLines.tsx';
import { MissingRecipe } from './MissingRecipe.tsx';

type Loaded = {
  foods: PersonalFood[];
  names: ReadonlyMap<string, string>;
  recipe: Recipe | null;
  portions: number | null;
};

type Props = { accountId: AccountId; online: boolean; zone: IanaZone; recipeId: Uuid | null };

export function RecipeBuilderScreen({ recipeId }: { recipeId: Uuid | null }) {
  const { accountId, online, zone } = useJournalContext();
  // Dropping the typed values after a conflict starts the builder again from a fresh read.
  const [attempt, setAttempt] = useState(0);
  if (accountId === null) return null;
  return (
    <Builder
      key={[accountId, recipeId ?? 'new', attempt].join(':')}
      accountId={accountId}
      online={online}
      zone={zone}
      recipeId={recipeId}
      onDrop={() => setAttempt((n) => n + 1)}
    />
  );
}

async function readBuilder(accountId: AccountId, recipeId: Uuid | null) {
  const [foods, names] = await Promise.all([
    foodPersonalFoods.listPersonalFoods({ accountId }),
    foodRecipes.listIngredientNames({ accountId }),
  ]);
  if (!foods.ok) return err(foods.error);
  if (!names.ok) return err(names.error);
  const base = { foods: foods.value, names: new Map(names.value.map((f) => [f.id as string, f.name])) };
  if (recipeId === null) return ok<Loaded>({ ...base, recipe: null, portions: null });
  const [list, nutrition] = await Promise.all([
    foodRecipes.listRecipes({ accountId }),
    foodRecipes.getNutrition({ accountId, recipeId }),
  ]);
  if (!list.ok) return err(list.error);
  if (!nutrition.ok) return err(nutrition.error);
  const recipe = list.value.find((r) => r.id === recipeId) ?? null;
  return ok<Loaded>({ ...base, recipe, portions: nutrition.value?.portions ?? null });
}

function Builder(props: Props & { onDrop: () => void }) {
  const { accountId, recipeId } = props;
  const [load, reload] = useLoad(() => readBuilder(accountId, recipeId), {
    key: `${accountId}:${recipeId ?? 'new'}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  if (load.status === 'ready' && recipeId !== null && !load.value.recipe) return <MissingRecipe />;
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {tRecipe(recipeId === null ? 'food.recipe.new' : 'food.recipe.edit')}
      </AppText>
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {load.status === 'ready' ? <Form {...props} loaded={load.value} /> : null}
    </Screen>
  );
}

function Form(props: Props & { loaded: Loaded; onDrop: () => void }) {
  const { accountId, zone, online, loaded } = props;
  const navigation = useNavigation();
  // Read once: a focus refetch never overwrites what is being typed.
  const [start] = useState(() => ({
    draft: recipeDraftOf(loaded.recipe, loaded.portions),
    revision: loaded.recipe?.revision ?? null,
    staleLines: storedLinesStale(loaded.recipe),
  }));
  const [draft, setDraft] = useState<Draft>(start.draft);
  const [errors, setErrors] = useState<RecipeFormErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [picking, setPicking] = useState(false);
  const [stale, setStale] = useState(false);
  const [saved, setSaved] = useState(false);
  const inFlight = useRef(false);
  const held = useRef<RecipeInput | null>(null);
  const rowKey = useRef(0);
  const foods = new Map(loaded.foods.map((f) => [f.id as string, f]));
  const own = loaded.foods.filter((f) => f.basis === 'per_100_g');
  const perPortion = recipePortionEnergy(draft, foods);

  const dirty = !saved && JSON.stringify(draft) !== JSON.stringify(start.draft);
  usePreventRemove(dirty, ({ data }) => confirmDiscard(() => navigation.dispatch(data.action)));
  // Left after the render that clears the guard above.
  useEffect(() => {
    if (saved) foodRoutes.back();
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
      foodRecipes.saveRecipe(input, { operationId, accountId }),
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
      return setFailure(t(recipeFailMessage(done.error)));
    }
    setSaved(true);
    AccessibilityInfo.announceForAccessibility(tRecipe('food.recipe.builder.saved'));
  };

  const propose = (): void => {
    const rows = parseIngredientLines(draft.typed, own).map((row) => ({
      key: ++rowKey.current,
      text: row.text,
      foodId: row.foodId ?? '',
      grams: row.grams === null ? '' : inputText(row.grams),
    }));
    update({ typed: '', pending: [...draft.pending, ...rows] });
  };

  const submit = (): void => {
    if (unconfirmed && held.current) return void send(held.current);
    const checked = validateRecipe({ name: draft.name, batchWeightGrams: draft.weight, ingredients: draft.lines });
    const found: RecipeFormErrors = checked.ok ? {} : recipeProblemTexts(checked.error);
    const portions = draft.portions.trim();
    if (portions !== '' && !RECIPE_PORTIONS.test(portions)) found.portions = 'food.recipe.builder.portionsWhole';
    const minutes = draft.cookMinutes.trim();
    if (minutes !== '' && !RECIPE_COOK_MINUTES.test(minutes))
      found.cookMinutes = 'food.recipe.builder.cookMinutesWhole';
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
      ...recipeExtraFields(draft, start, loaded.names, true),
    };
    held.current =
      props.recipeId === null || start.revision === null
        ? { ...values, entryZone: zone }
        : { ...values, recipeId: props.recipeId, baseRevision: start.revision };
    void send(held.current);
  };

  const withError = (key: FoodRecipeKey | MessageKey | undefined): { errorText?: string } =>
    key === undefined ? {} : { errorText: recipeText(key) };

  return (
    <>
      <TextField
        label={tRecipe('food.recipe.builder.name')}
        value={draft.name}
        editable={!unconfirmed}
        onChangeText={(name) => update({ name })}
        {...withError(errors.name)}
      />
      <AppText accessibilityRole="header">{tRecipe('food.recipe.ingredients')}</AppText>
      {draft.lines.map((line, index) => {
        const food = foods.get(line.foodId);
        const name = loaded.names.get(line.foodId) ?? food?.name ?? t('food.entry.unnamed');
        return (
          <ListRow
            key={index}
            title={name}
            subtitle={recipeLineText(food, line.grams)}
            trailing={
              <Button
                variant="secondary"
                label={t('action.delete')}
                accessibilityLabel={t('a11y.itemAction', { action: t('action.delete'), item: name })}
                disabled={unconfirmed}
                onPress={() => update({ lines: draft.lines.filter((_, at) => at !== index) })}
              />
            }
          />
        );
      })}
      {errors.ingredients ? <ErrorCaption text={recipeText(errors.ingredients)} /> : null}
      <Button
        variant="secondary"
        label={tRecipe('food.recipe.builder.addIngredient')}
        disabled={unconfirmed}
        onPress={() => setPicking(true)}
      />
      <IngredientLines
        typed={draft.typed}
        pending={draft.pending}
        foods={own}
        disabled={unconfirmed}
        onTyped={(typed) => update({ typed })}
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
      <TextField
        label={tRecipe('food.recipe.builder.weight')}
        hint={t('food.measure.g')}
        keyboardType="decimal-pad"
        value={draft.weight}
        editable={!unconfirmed}
        onChangeText={(weight) => update({ weight })}
        {...withError(errors.weight)}
      />
      <TextField
        label={tRecipe('food.recipe.builder.portions')}
        keyboardType="number-pad"
        value={draft.portions}
        editable={!unconfirmed}
        onChangeText={(portions) => update({ portions })}
        {...withError(errors.portions)}
      />
      <TextField
        label={tRecipe('food.recipe.builder.cookMinutes')}
        keyboardType="number-pad"
        value={draft.cookMinutes}
        editable={!unconfirmed}
        onChangeText={(cookMinutes) => update({ cookMinutes })}
        {...withError(errors.cookMinutes)}
      />
      <ChoiceGroup<string>
        legend={tRecipe('food.recipe.builder.cost')}
        value={draft.costLevel}
        options={[
          { value: '', label: tRecipe('food.recipe.builder.noCost') },
          ...RECIPE_COST_LEVELS.map((level) => ({ value: level as string, label: t(`food.ideas.cost.${level}`) })),
        ]}
        disabled={unconfirmed}
        onChange={(level) => update({ costLevel: level as Draft['costLevel'] })}
      />
      {perPortion ? <AppText>{tLines('food.recipe.lines.perPortion', { energy: perPortion })}</AppText> : null}
      {failure ? <StatusBanner tone="error" message={failure} /> : null}
      {stale ? <Button variant="secondary" label={t('conflict.drop')} onPress={props.onDrop} /> : null}
      <Button
        label={unconfirmed ? t('action.retry') : tRecipe('food.recipe.builder.save')}
        disabled={busy}
        onPress={submit}
      />
      <IngredientSheet
        open={picking}
        foods={own}
        onClose={() => setPicking(false)}
        onAdd={(line) => {
          setPicking(false);
          update({ lines: [...draft.lines, line] });
        }}
      />
    </>
  );
}

/** UI-194: one of the own foods per 100 g and its grams. */
function IngredientSheet(props: {
  open: boolean;
  foods: PersonalFood[];
  onClose: () => void;
  onAdd: (line: Line) => void;
}) {
  const [foodId, setFoodId] = useState<Uuid | null>(null);
  const [grams, setGrams] = useState('');
  const [errors, setErrors] = useState<{ food?: string; grams?: string }>({});
  const reset = () => {
    setFoodId(null);
    setGrams('');
    setErrors({});
  };
  const close = () => {
    reset();
    props.onClose();
  };
  const add = (): void => {
    const food = props.foods.find((f) => f.id === foodId);
    const parsed = parseDecimalRo(grams);
    const positive = parsed.ok && parsed.value !== '0' && !parsed.value.startsWith('-');
    if (!food || !positive) {
      return setErrors({
        ...(food ? {} : { food: tRecipe('food.recipe.builder.chooseFood') }),
        ...(positive ? {} : { grams: tRecipe('food.recipe.builder.weightPositive') }),
      });
    }
    reset();
    props.onAdd({ foodId: food.id, grams: grams.trim() });
  };
  return (
    <BottomSheet open={props.open} title={tRecipe('food.recipe.builder.addIngredient')} onClose={close}>
      {props.foods.length === 0 ? (
        <AppText>{t('food.personal.empty')}</AppText>
      ) : (
        <>
          <ChoiceGroup<string>
            legend={tRecipe('food.recipe.builder.food')}
            layout="stack"
            value={foodId}
            options={props.foods.map((food) => ({ value: food.id as string, label: food.name }))}
            onChange={(id) => setFoodId(id as Uuid)}
            {...(errors.food ? { errorText: errors.food } : {})}
          />
          <TextField
            label={tRecipe('food.recipe.builder.grams')}
            hint={t('food.measure.g')}
            keyboardType="decimal-pad"
            value={grams}
            onChangeText={setGrams}
            {...(errors.grams ? { errorText: errors.grams } : {})}
          />
        </>
      )}
      <AppText>{tRecipe('food.recipe.builder.hint')}</AppText>
      {props.foods.length > 0 ? <Button label={tRecipe('food.recipe.builder.add')} onPress={add} /> : null}
      <Button variant="secondary" label={tRecipe('food.recipe.builder.cancel')} onPress={close} />
    </BottomSheet>
  );
}
