// RT-95 SCR-101 /food/library, or ?id=<uuid> for one recipe; closed while F-128 or F-099 is off, as on the web.
import { parseUuid } from '@reps/shared/ids';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURE_F_099, FEATURE_F_128 } from '../../../src/features/feature-constants.ts';
import { LibraryRecipeScreen } from '../../../src/features/food/LibraryRecipeScreen.tsx';
import { MissingRecipe } from '../../../src/features/food/MissingRecipe.tsx';
import { RecipeLibraryScreen } from '../../../src/features/food/RecipeLibraryScreen.tsx';

export default function Route() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!(FEATURE_F_128 && FEATURE_F_099)) return <Redirect href="/food" />;
  if (typeof id !== 'string') return <RecipeLibraryScreen />;
  const parsed = parseUuid(id);
  return parsed.ok ? <LibraryRecipeScreen key={parsed.value} recipeId={parsed.value} /> : <MissingRecipe />;
}
