// SCR-072, the recipes tab (audit S31, F-099; drawing UI-192): the client's own recipes with their energy per portion, or
// per 100 g cooked where no portions count is set, and the way to a new one. Read-only.
import { useCallback, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { FoodRecipes, Recipe, RecipeSummary } from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { Button, EmptyState, LoadingState, readFailureText, useDocumentTitle, useLoad } from '../../../ui-kit/index.ts';
import { energyText } from './shared.ts';
import './food.css';

export interface RecipeListScreenProps {
  recipes: FoodRecipes;
  accountId: AccountId;
  tabs: ReactNode;
  /** Where a row leads: the recipe's screen, or the builder where that screen is not in the build. */
  recipeHref(id: Uuid): string;
  newHref: string;
}

type Loaded = { list: Recipe[]; summaries: ReadonlyMap<Uuid, RecipeSummary> };

export function RecipeListScreen({
  recipes,
  accountId,
  tabs,
  recipeHref,
  newHref,
}: RecipeListScreenProps): ReactElement {
  useDocumentTitle(t('food.personal.title'));
  const read = useCallback(async () => {
    const [list, summaries] = await Promise.all([
      recipes.listRecipes({ accountId }),
      recipes.listSummaries({ accountId }),
    ]);
    if (!list.ok) return err(list.error);
    if (!summaries.ok) return err(summaries.error);
    return ok({ list: list.value, summaries: new Map(summaries.value.map((row) => [row.recipeId, row])) });
  }, [recipes, accountId]);
  const [load, reload] = useLoad<Loaded, { readonly kind: string }>(read);

  const meta = (summary: RecipeSummary): string =>
    tRecipe(summary.per === 'portion' ? 'food.recipe.list.perPortion' : 'food.recipe.list.per100g', {
      energy: energyText(summary.energy, summary.energyUnit),
    });

  return (
    <div className="screen food">
      <h1 tabIndex={-1} className="screen__title">
        {t('food.personal.title')}
      </h1>
      {tabs}
      <section aria-label={tRecipe('food.recipe.list.label')}>
        {load.status === 'loading' ? <LoadingState rows={3} /> : null}
        {load.status === 'error' ? (
          <div>
            <p role="alert">{readFailureText(load.error)}</p>
            <Button variant="secondary" onPress={reload}>
              {t('action.retry')}
            </Button>
          </div>
        ) : null}
        {load.status === 'ready' && load.value.list.length === 0 ? (
          <EmptyState text={tRecipe('food.recipe.list.empty')} />
        ) : null}
        {load.status === 'ready' && load.value.list.length > 0 ? (
          <ul className="food__list">
            {load.value.list.map((recipe) => {
              const summary = load.value.summaries.get(recipe.id);
              return (
                <li key={recipe.id} className="food__entry">
                  <a className="link link--standalone food__entry-text" href={recipeHref(recipe.id)}>
                    {recipe.name}
                  </a>
                  {summary ? <span className="food__meta">{meta(summary)}</span> : null}
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>
      <a className="link link--standalone" href={newHref}>
        {tRecipe('food.recipe.new')}
      </a>
    </div>
  );
}
