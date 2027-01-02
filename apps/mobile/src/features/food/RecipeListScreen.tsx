// SCR-072, the recipes tab (web: food/ui/RecipeListScreen.tsx; F-099, drawing UI-192): the own recipes with their energy
// per portion, or per 100 g cooked where no portions count is set, and the way to a new one. Read-only.
import { t } from '@reps/i18n';
import { recipeMetaText } from '@reps/app-core/recipe';
import { tRecipe } from '@reps/i18n/food-recipe';
import { foodRecipes } from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { AppText, BackControl, Button, Card, ListRow, Screen } from '@reps/ui-native';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { FEATURE_F_017, FEATURE_F_115, FEATURE_F_128 } from '../feature-constants.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { RecipeTabs } from './RecipeTabs.tsx';

export function RecipeListScreen() {
  const { accountId } = useJournalContext();
  if (accountId === null) return null;
  return <Recipes key={accountId} accountId={accountId} />;
}

function Recipes({ accountId }: { accountId: AccountId }) {
  const read = async () => {
    const [list, summaries] = await Promise.all([
      foodRecipes.listRecipes({ accountId }),
      foodRecipes.listSummaries({ accountId }),
    ]);
    if (!list.ok) return err(list.error);
    if (!summaries.ok) return err(summaries.error);
    return ok({ list: list.value, summaries: new Map(summaries.value.map((row) => [row.recipeId, row])) });
  };
  const [load, reload] = useLoad(read, { key: accountId, onUnauthenticated: strengthRoutes.signIn });
  // The recipe's screen where that is in the build, else the builder.
  const open = FEATURE_F_115 && FEATURE_F_017 ? foodRoutes.recipe : foodRoutes.recipeBuilder;

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {t('food.personal.title')}
      </AppText>
      <RecipeTabs current="recipes" />
      <Card>
        {load.status === 'loading' ? <LoadingLine /> : null}
        {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
        {load.status === 'ready' && load.value.list.length === 0 ? (
          <AppText color="muted">{tRecipe('food.recipe.list.empty')}</AppText>
        ) : null}
        {load.status === 'ready'
          ? load.value.list.map((recipe) => {
              const summary = load.value.summaries.get(recipe.id);
              return (
                <ListRow
                  key={recipe.id}
                  title={recipe.name}
                  {...(summary ? { subtitle: recipeMetaText(summary) } : {})}
                  onPress={() => open(recipe.id)}
                />
              );
            })
          : null}
      </Card>
      <Button label={tRecipe('food.recipe.new')} onPress={() => foodRoutes.recipeBuilder()} />
      {FEATURE_F_128 ? <ListRow title={tRecipe('food.library.link')} onPress={() => foodRoutes.library()} /> : null}
    </Screen>
  );
}
