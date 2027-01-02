// RT-81 SCR-088 /food/recipe?id=<uuid>; closed while F-115 or F-017 is off, as on the web.
import { parseUuid } from '@reps/shared/ids';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURE_F_017, FEATURE_F_115 } from '../../../src/features/feature-constants.ts';
import { MissingRecipe } from '../../../src/features/food/MissingRecipe.tsx';
import { RecipeScreen } from '../../../src/features/food/RecipeScreen.tsx';

export default function Route() {
  const { id, copied } = useLocalSearchParams<{ id?: string; copied?: string }>();
  if (!(FEATURE_F_115 && FEATURE_F_017)) return <Redirect href="/food" />;
  const parsed = parseUuid(typeof id === 'string' ? id : '');
  return parsed.ok ? (
    <RecipeScreen key={parsed.value} recipeId={parsed.value} copied={copied === '1'} />
  ) : (
    <MissingRecipe />
  );
}
