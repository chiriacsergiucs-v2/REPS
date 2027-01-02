// SCR-101, one recipe of the library (web: the detail of food/ui/RecipeLibraryScreen.tsx; F-128): its ingredients and
// steps, and the copy into the own recipes (C-FO-101). A retry of a copy sends the held operation id and writes once
// (ADR-010).
import { libraryAmountText, libraryMetaText } from '@reps/app-core/recipe-library';
import { foodLibrary } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/food-keys';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { Uuid } from '@reps/shared/ids';
import { AppText, BackControl, Button, Card, Screen, StatusBanner, useTheme } from '@reps/ui-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { FEATURE_F_017, FEATURE_F_115 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, ROUTE_PATHS, strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useSingleFlight } from '../use-single-flight.ts';
import { useLoad } from '../useLoad.ts';

export function LibraryRecipeScreen({ recipeId }: { recipeId: Uuid }) {
  const theme = useTheme();
  const { accountId, online, zone } = useJournalContext();
  const [load, reload] = useLoad(() => foodLibrary.getRecipe({ id: recipeId }), {
    key: accountId === null ? null : `${accountId}:${recipeId}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, once] = useSingleFlight();
  if (accountId === null) return null;
  const recipe = load.status === 'ready' ? load.value : null;

  const steps = (recipe?.steps ?? []).map((step, index) => `${index + 1}. ${step}`);

  const copy = async () => {
    if (!online) return setError(t('error.offlineWrite'));
    setError(null);
    const input = { libraryRecipeId: recipeId, entryZone: zone };
    const done = await runWithPending(
      pendingKey(accountId, 'food_copy_library_recipe', recipeId),
      input,
      (operationId) => foodLibrary.copyRecipe(input, { operationId, accountId }),
    );
    if (!done.ok) return setError(t(baseCommandMessage(done.error) ?? 'error.generic'));
    // The copy takes this screen's place, so Back leads to the search. Its own screen, where that is in the build, says
    // that it was copied.
    if (FEATURE_F_115 && FEATURE_F_017)
      return router.replace({ pathname: ROUTE_PATHS.foodRecipe, params: { id: done.value.id, copied: '1' } });
    AccessibilityInfo.announceForAccessibility(tRecipe('food.library.copied'));
    router.replace(ROUTE_PATHS.foodRecipes);
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title">{recipe?.title ?? tRecipe('food.library.title')}</AppText>
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {load.status === 'ready' && !recipe ? <AppText color="muted">{tRecipe('food.library.empty')}</AppText> : null}
      {recipe ? (
        <>
          <AppText color="muted">{libraryMetaText(recipe)}</AppText>
          <Card title={tRecipe('food.recipe.ingredients')}>
            {recipe.ingredients.map((line, index) => (
              <View
                key={index}
                accessible
                style={{ flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.space4 }}
              >
                <AppText>{line.foodName}</AppText>
                <AppText color="muted">{libraryAmountText(line)}</AppText>
              </View>
            ))}
          </Card>
          {steps.length > 0 ? (
            <Card title={tRecipe('food.library.steps')}>
              {steps.map((step, index) => (
                <AppText key={index}>{step}</AppText>
              ))}
            </Card>
          ) : null}
          {error ? <StatusBanner tone="error" message={error} /> : null}
          <Button label={tRecipe('food.library.copy')} disabled={busy} onPress={() => once(copy)} />
        </>
      ) : null}
      <AppText variant="caption" color="muted" align="center">
        {tRecipe('food.library.attribution')}
      </AppText>
    </Screen>
  );
}
