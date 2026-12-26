// The two tabs of SCR-072 (web: food/ui/RecipeTabs.tsx; drawing UI-192): own foods and recipes. Changing tab replaces the
// screen, so Back leaves to where the person came from.
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import { Button, useTheme } from '@reps/ui-native';
import { router } from 'expo-router';
import { View } from 'react-native';
import { ROUTE_PATHS } from '../routes.ts';

export function RecipeTabs({ current }: { current: 'foods' | 'recipes' }) {
  const theme = useTheme();
  return (
    <View
      accessibilityLabel={t('food.personal.title')}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}
    >
      <Button
        variant="secondary"
        selected={current === 'foods'}
        label={tRecipe('food.recipe.tab.foods')}
        onPress={() => {
          if (current !== 'foods') router.replace(ROUTE_PATHS.foodPersonalFoods);
        }}
      />
      <Button
        variant="secondary"
        selected={current === 'recipes'}
        label={tRecipe('food.recipe.tab.recipes')}
        onPress={() => {
          if (current !== 'recipes') router.replace(ROUTE_PATHS.foodRecipes);
        }}
      />
    </View>
  );
}
