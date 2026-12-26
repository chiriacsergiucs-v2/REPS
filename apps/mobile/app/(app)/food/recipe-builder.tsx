// The recipe builder /food/recipe-builder?id=<uuid> (web: `?reteta=` of RT-49); without an id, a new recipe.
import { parseUuid } from '@reps/shared/ids';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURE_F_099 } from '../../../src/features/feature-constants.ts';
import { RecipeBuilderScreen } from '../../../src/features/food/RecipeBuilderScreen.tsx';
import { RecipeMissing } from '../../../src/features/food/RecipeMissing.tsx';

export default function Route() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!FEATURE_F_099) return <Redirect href="/food" />;
  if (id === undefined) return <RecipeBuilderScreen recipeId={null} />;
  const parsed = parseUuid(id);
  return parsed.ok ? <RecipeBuilderScreen key={parsed.value} recipeId={parsed.value} /> : <RecipeMissing />;
}
