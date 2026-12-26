// RT-49 SCR-072 recipes tab /food/recipes; closed while F-099 is off, as on the web.
import { Redirect } from 'expo-router';
import { FEATURE_F_099 } from '../../../src/features/feature-constants.ts';
import { RecipeListScreen } from '../../../src/features/food/RecipeListScreen.tsx';

export default function Route() {
  return FEATURE_F_099 ? <RecipeListScreen /> : <Redirect href="/food" />;
}
