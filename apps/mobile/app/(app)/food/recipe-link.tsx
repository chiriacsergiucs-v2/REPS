// RT-83 SCR-092 /food/recipe-link?id=<uuid>; closed while F-119, F-115 or F-017 is off, as on the web.
import { parseUuid } from '@reps/shared/ids';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURE_F_017, FEATURE_F_115, FEATURE_F_119 } from '../../../src/features/feature-constants.ts';
import { RecipeLinkScreen } from '../../../src/features/food/RecipeLinkScreen.tsx';
import { MissingRecipe } from '../../../src/features/food/MissingRecipe.tsx';

export default function Route() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!(FEATURE_F_119 && FEATURE_F_115 && FEATURE_F_017)) return <Redirect href="/food" />;
  const parsed = parseUuid(typeof id === 'string' ? id : '');
  return parsed.ok ? <RecipeLinkScreen key={parsed.value} recipeId={parsed.value} /> : <MissingRecipe />;
}
