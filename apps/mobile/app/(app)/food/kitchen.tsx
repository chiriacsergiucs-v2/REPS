// RT-86 SCR-100 /food/kitchen?recipeId=<uuid> (F-127); closed like the web route when its feature constants are off.
import { parseUuid } from '@reps/shared/ids';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURE_F_017, FEATURE_F_115, FEATURE_F_127 } from '../../../src/features/feature-constants.ts';
import { KitchenModeScreen } from '../../../src/features/food/KitchenModeScreen.tsx';
import { MissingRecipe } from '../../../src/features/food/MissingRecipe.tsx';

export default function Route() {
  const { recipeId } = useLocalSearchParams<{ recipeId?: string }>();
  if (!(FEATURE_F_127 && FEATURE_F_115 && FEATURE_F_017)) return <Redirect href="/food" />;
  const parsed = parseUuid(typeof recipeId === 'string' ? recipeId : '');
  return parsed.ok ? <KitchenModeScreen key={parsed.value} recipeId={parsed.value} /> : <MissingRecipe />;
}
