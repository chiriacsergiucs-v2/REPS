// The two tabs of SCR-072 (drawing UI-192): own foods and recipes, each a link so the system Back walks between them.
import type { ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import './food.css';

export interface RecipeTabsProps {
  current: 'foods' | 'recipes';
  foodsHref: string;
  recipesHref: string;
}

export function RecipeTabs({ current, foodsHref, recipesHref }: RecipeTabsProps): ReactElement {
  return (
    <nav className="food__tabs" aria-label={t('food.personal.title')}>
      <a className="food__tab" href={foodsHref} aria-current={current === 'foods' ? 'page' : undefined}>
        {tRecipe('food.recipe.tab.foods')}
      </a>
      <a className="food__tab" href={recipesHref} aria-current={current === 'recipes' ? 'page' : undefined}>
        {tRecipe('food.recipe.tab.recipes')}
      </a>
    </nav>
  );
}
