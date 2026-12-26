// The steps of one recipe on their own screen (web: the step editor and the kitchen mode link of RecipeScreen, SCR-088).
import { t } from '@reps/i18n';
import { tPrep } from '@reps/i18n/food-prep';
import { foodRecipes } from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { AppText, BackControl, Button, Screen } from '@reps/ui-native';
import { FEATURE_F_127 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { MissingRecipe } from './MissingRecipe.tsx';
import { RecipeStepsEditor } from './RecipeStepsEditor.tsx';

export function RecipeStepsScreen({ recipeId }: { recipeId: Uuid }) {
  const { accountId } = useJournalContext();
  if (accountId === null) return null;
  return <Steps key={accountId} accountId={accountId} recipeId={recipeId} />;
}

function Steps({ accountId, recipeId }: { accountId: AccountId; recipeId: Uuid }) {
  const [load, reload] = useLoad(() => foodRecipes.listRecipes({ accountId }), {
    key: `${accountId}:${recipeId}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const recipe = load.status === 'ready' ? load.value.find((found) => found.id === recipeId) : undefined;
  if (load.status === 'ready' && !recipe) return <MissingRecipe />;
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {recipe ? (
        <>
          <AppText variant="title" accessibilityRole="header">
            {recipe.name}
          </AppText>
          {FEATURE_F_127 ? (
            <Button
              variant="secondary"
              label={tPrep('food.kitchen.open')}
              onPress={() => foodRoutes.kitchen(recipeId)}
            />
          ) : null}
          <RecipeStepsEditor
            recipeId={recipeId}
            revision={recipe.revision}
            readRevision={async () => {
              const read = await foodRecipes.listRecipes({ accountId });
              return (read.ok && read.value.find((r) => r.id === recipeId)?.revision) || null;
            }}
          />
        </>
      ) : null}
    </Screen>
  );
}
