// SCR-088 Recipe (web: food/ui/RecipeScreen.tsx; F-115, drawing UI-164): the values of one portion from the database view,
// the ingredient amounts, one action that logs one portion and one that logs a chosen weight (per 100 g, ADR-052). The
// entry is an ordinary one for today that names the recipe. A retry resends the held operation id and writes once
// (ADR-010). A recipe without per-portion values has nothing to log by portion and says so. The source link (F-119) and
// the way to the builder (F-099) show only while their feature is on.
import { t, pluralText } from '@reps/i18n';
import { dayTotalLines } from '@reps/app-core/food';
import { entryValue } from '@reps/app-core/recipe';
import { tRecipe } from '@reps/i18n/food-recipe';
import { tPrep } from '@reps/i18n/food-prep';
import { tRunA } from '@reps/i18n/run-a';
import {
  foodData,
  foodRecipes,
  formatAmount,
  formatEnergy,
  validateFoodEntryInput,
  type DayTotals,
  type FoodEntryInput,
  type LabelEntryDraft,
  type Recipe,
  type RecipeNutrition,
  type RecipePer100g,
} from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import { AppText, BackControl, Button, Card, ListRow, Screen, StatTile, TextField, useTheme } from '@reps/ui-native';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { FEATURE_F_099, FEATURE_F_114, FEATURE_F_119, FEATURE_F_127 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import type { Note } from './forms.ts';
import { NoteLine } from './NoteLine.tsx';
import { MissingRecipe } from './MissingRecipe.tsx';
import { SourceLinkButton } from './RecipeLinkScreen.tsx';
import { commandMessage, decimalText, UNIT_KEY } from './shared.ts';

type Loaded = {
  recipe: Recipe | null;
  nutrition: RecipeNutrition | null;
  per100g: RecipePer100g | null;
  names: ReadonlyMap<string, string>;
};

type Context = { accountId: AccountId; online: boolean; today: CivilDate; zone: IanaZone };

type Source = Pick<LabelEntryDraft, 'foodName' | 'labelEnergyValue' | 'energyUnit' | 'basis' | 'macros' | 'recipeId'>;

export function RecipeScreen({ recipeId }: { recipeId: Uuid }) {
  const { accountId, online, today, zone } = useJournalContext();
  if (accountId === null) return null;
  return (
    <RecipeView key={[accountId, recipeId].join(':')} recipeId={recipeId} ctx={{ accountId, online, today, zone }} />
  );
}

async function readRecipe(accountId: AccountId, recipeId: Uuid) {
  const [listed, nutrition, per100g, names] = await Promise.all([
    foodRecipes.listRecipes({ accountId }),
    foodRecipes.getNutrition({ accountId, recipeId }),
    foodRecipes.getPer100g({ accountId, recipeId }),
    foodRecipes.listIngredientNames({ accountId }),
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
}

function RecipeView({ recipeId, ctx }: { recipeId: Uuid; ctx: Context }) {
  const theme = useTheme();
  const { accountId, today } = ctx;
  const [load, reload] = useLoad(() => readRecipe(accountId, recipeId), {
    key: `${accountId}:${recipeId}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const [totals, setTotals] = useState<DayTotals | null>(null);
  const dayRead = useRef(0);

  /** The day totals are read again after a log, by portion or by amount. */
  const readDay = async () => {
    const latest = ++dayRead.current;
    const read = await foodData.getFoodDay({ date: today, accountId });
    if (latest !== dayRead.current) return;
    setTotals(read.ok ? read.value.totals : null);
  };

  const loaded = load.status === 'ready' ? load.value : null;
  if (loaded && !loaded.recipe) return <MissingRecipe />;
  const recipe = loaded?.recipe ?? null;
  const nutrition = loaded?.nutrition ?? null;
  const portions = nutrition?.portions ?? null;
  const unit = nutrition?.energyUnit ?? null;
  const energy = portions === null ? null : (nutrition?.energy ?? null);

  const portionSource = (): Source | null => {
    if (!recipe || !nutrition || energy === null || unit === null) return null;
    const { protein, fat, carbohydrate } = nutrition;
    return {
      recipeId,
      foodName: recipe.name,
      basis: 'per_serving',
      energyUnit: unit,
      labelEnergyValue: entryValue(energy),
      macros: {
        ...(protein === null ? {} : { proteinPerBasis: entryValue(protein) }),
        ...(fat === null ? {} : { fatPerBasis: entryValue(fat) }),
        ...(carbohydrate === null ? {} : { carbohydratePerBasis: entryValue(carbohydrate) }),
      },
    };
  };
  const per100g = loaded?.per100g ?? null;
  const portion = portionSource();

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {recipe?.name ?? t('nav.food')}
      </AppText>
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {recipe && loaded ? (
        <>
          {portions !== null ? (
            <AppText>{pluralText(tRecipe('food.recipe.perPortion.intro', { n: String(portions) }), portions)}</AppText>
          ) : null}
          {energy !== null && unit !== null && nutrition ? (
            <Card title={tRecipe('food.recipe.perPortion.title')}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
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
              </View>
            </Card>
          ) : (
            <AppText>{tRecipe('food.recipe.perPortion.none')}</AppText>
          )}
          <AppText accessibilityRole="header">{tRecipe('food.recipe.ingredients')}</AppText>
          {/* A copied library recipe has its lines as text only (C-FO-101). */}
          {recipe.ingredients.length === 0
            ? recipe.copiedLines?.map((text, index) => <ListRow key={index} title={text} />)
            : null}
          {recipe.ingredients.map((line, index) => (
            <ListRow
              key={index}
              title={loaded.names.get(line.foodId) ?? t('food.entry.unnamed')}
              subtitle={[decimalText(line.grams), t('food.measure.g')].join(' ')}
            />
          ))}
          {recipe.ingredients.length > 0 && recipe.copiedLines?.length ? (
            <>
              <AppText accessibilityRole="header">{tRecipe('food.recipe.copiedLines')}</AppText>
              {recipe.copiedLines.map((text, index) => (
                <ListRow key={index} title={text} />
              ))}
            </>
          ) : null}
          {FEATURE_F_127 ? (
            <Button
              variant="secondary"
              label={tPrep('food.kitchen.open')}
              onPress={() => foodRoutes.kitchen(recipe.id)}
            />
          ) : null}
          {FEATURE_F_114 ? (
            <Button
              variant="secondary"
              label={tPrep('food.steps.title')}
              onPress={() => foodRoutes.recipeSteps(recipe.id)}
            />
          ) : null}
          {totals ? dayTotalLines(totals).map((line) => <AppText key={line}>{line}</AppText>) : null}
          {portion ? (
            <LogPortion source={portion} recipeId={recipeId} ctx={ctx} onLogged={() => void readDay()} />
          ) : null}
          {FEATURE_F_119 && (recipe.ingredients.length > 0 || recipe.sourceUrl) ? (
            <>
              {recipe.sourceUrl === null ? null : (
                <SourceLinkButton url={recipe.sourceUrl} label={tRunA('food.recipe.openSource')} />
              )}
              <Button
                variant="secondary"
                label={tRunA('food.recipe.link.title')}
                onPress={() => foodRoutes.recipeLink(recipe.id)}
              />
            </>
          ) : null}
          {FEATURE_F_099 ? (
            <Button
              variant="secondary"
              label={tRecipe('food.recipe.edit')}
              onPress={() => foodRoutes.recipeBuilder(recipe.id)}
            />
          ) : null}
          {per100g ? (
            <LogAmount
              source={{
                recipeId,
                foodName: recipe.name,
                basis: 'per_100_g',
                energyUnit: per100g.energyUnit,
                labelEnergyValue: per100g.energy,
                macros: {
                  ...(per100g.protein === null ? {} : { proteinPerBasis: per100g.protein }),
                  ...(per100g.fat === null ? {} : { fatPerBasis: per100g.fat }),
                  ...(per100g.carbohydrate === null ? {} : { carbohydratePerBasis: per100g.carbohydrate }),
                },
              }}
              recipeId={recipeId}
              ctx={ctx}
              onLogged={() => void readDay()}
            />
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

type LogProps = { source: Source; recipeId: Uuid; ctx: Context; onLogged: () => void };

/** The one way an entry is made from the recipe and an amount of it, with the command held across a retry. */
function useLogRecipe({ source, recipeId, ctx, onLogged }: LogProps) {
  const { accountId, online, today, zone } = ctx;
  const [note, setNote] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const log = async (amount: string, measure: 'serving' | null, invalid: string): Promise<boolean> => {
    if (inFlight.current) return false;
    const checked = validateFoodEntryInput({
      ...source,
      route: 'manual',
      preparationState: 'not_stated',
      weighedPrepared: false,
      portionQuantity: amount,
      portionMeasure: measure,
      journalDate: today,
      entryZone: zone,
      copiedFrom: null,
    });
    if (!checked.ok) {
      const portion = checked.error.some((problem) => problem.field === 'portionQuantity');
      setNote({ tone: 'error', text: portion ? invalid : t('error.generic') });
      return false;
    }
    if (!online) {
      setNote({ tone: 'error', text: t('error.offlineWrite') });
      return false;
    }
    inFlight.current = true;
    setBusy(true);
    setNote(null);
    const input: FoodEntryInput = checked.value;
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_entry', recipeId, today, measure ?? 'amount'),
      input,
      (operationId) => foodData.saveFoodEntry(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      setNote({ tone: 'error', text: t(commandMessage(done.error)) });
      return false;
    }
    setNote({ tone: 'ok', text: t('food.saved') });
    onLogged();
    return true;
  };
  return { log, note, busy, clear: () => setNote(null) };
}

function LogPortion(props: LogProps) {
  const { log, note, busy } = useLogRecipe(props);
  return (
    <>
      <NoteLine note={note} />
      <Button
        label={tRecipe('food.recipe.perPortion.log')}
        disabled={busy}
        onPress={() => void log('1', 'serving', t('error.generic'))}
      />
    </>
  );
}

function LogAmount(props: LogProps) {
  const [amount, setAmount] = useState('');
  const { log, note, busy, clear } = useLogRecipe(props);
  const save = async () => {
    if (await log(amount, null, t('food.personal.portionQuantity.positive'))) setAmount('');
  };
  return (
    <>
      <TextField
        label={t('food.detail.portion')}
        hint={t('food.measure.g')}
        keyboardType="decimal-pad"
        value={amount}
        onChangeText={(next) => {
          setAmount(next);
          clear();
        }}
      />
      <NoteLine note={note} />
      <Button
        variant="secondary"
        label={t('food.form.save')}
        accessibilityLabel={t('a11y.itemAction', { action: t('food.form.save'), item: props.source.foodName ?? '' })}
        disabled={busy}
        onPress={() => void save()}
      />
    </>
  );
}
