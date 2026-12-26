// The step editor of SCR-088 /food/recipe-steps?recipeId=<uuid> (F-114); closed when its feature constants are off.
import { parseUuid } from '@reps/shared/ids';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURE_F_017, FEATURE_F_114, FEATURE_F_115 } from '../../../src/features/feature-constants.ts';
import { MissingRecipe } from '../../../src/features/food/MissingRecipe.tsx';
import { RecipeStepsScreen } from '../../../src/features/food/RecipeStepsScreen.tsx';

export default function Route() {
  const { recipeId } = useLocalSearchParams<{ recipeId?: string }>();
  if (!(FEATURE_F_114 && FEATURE_F_115 && FEATURE_F_017)) return <Redirect href="/food" />;
  const parsed = parseUuid(typeof recipeId === 'string' ? recipeId : '');
  return parsed.ok ? <RecipeStepsScreen key={parsed.value} recipeId={parsed.value} /> : <MissingRecipe />;
}
