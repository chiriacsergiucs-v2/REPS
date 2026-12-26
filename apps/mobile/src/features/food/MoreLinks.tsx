// The entries of the day view to the screens of Task 896 and to the goals, each behind the constant of its web route.
import { t, type MessageKey } from '@reps/i18n';
import { tTrends } from '@reps/i18n/trends';
import { tPlan } from '@reps/i18n/food-plan';
import { tStory } from '@reps/i18n/w2food';
import type { CivilDate } from '@reps/shared/time';
import { List, ListRow } from '@reps/ui-native';
import { foodRoutes } from '../routes.ts';
import { tGrocery } from '@reps/i18n/food-grocery';
import { tRecipe } from '@reps/i18n/food-recipe';
import {
  FEATURE_F_014,
  FEATURE_F_017,
  FEATURE_F_031,
  FEATURE_F_093,
  FEATURE_F_094,
  FEATURE_F_095,
  FEATURE_F_099,
  FEATURE_F_109,
  FEATURE_F_117,
  FEATURE_F_118,
  FEATURE_F_125,
  FEATURE_F_137,
} from '../feature-constants.ts';

type Link = { key: MessageKey; open: () => void; shown: boolean };

export function MoreLinks({ date }: { date: CivilDate }) {
  const links: ReadonlyArray<Link> = [
    { key: 'food.savedMeal.saveAction', open: () => foodRoutes.meals(date), shown: FEATURE_F_014 && FEATURE_F_017 },
    {
      key: 'food.ideas.link',
      open: () => foodRoutes.ideas(date),
      shown: FEATURE_F_117 && FEATURE_F_017 && (FEATURE_F_093 || FEATURE_F_095),
    },
    { key: 'food.personal.title', open: foodRoutes.personalFoods, shown: FEATURE_F_099 },
    { key: 'food.report.title', open: foodRoutes.report, shown: FEATURE_F_017 },
    { key: 'food.analysis.title', open: foodRoutes.analysis, shown: FEATURE_F_017 && FEATURE_F_094 },
    { key: 'food.routine.title', open: foodRoutes.routines, shown: FEATURE_F_031 && FEATURE_F_017 },
  ];
  return (
    <List>
      <ListRow title={t('food.goals.link')} onPress={() => foodRoutes.goals()} />
      {links.map((link) => (link.shown ? <ListRow key={link.key} title={t(link.key)} onPress={link.open} /> : null))}
      {FEATURE_F_099 ? <ListRow title={tRecipe('food.recipe.tab.recipes')} onPress={foodRoutes.recipes} /> : null}
      {FEATURE_F_118 ? <ListRow title={tGrocery('food.grocery.title')} onPress={foodRoutes.grocery} /> : null}
      {FEATURE_F_125 ? <ListRow title={tTrends('food.trends.link')} onPress={foodRoutes.trends} /> : null}
      {FEATURE_F_109 ? <ListRow title={tPlan('food.plan.title')} onPress={foodRoutes.plan} /> : null}
      {FEATURE_F_017 && FEATURE_F_137 ? (
        <ListRow title={tStory('food.story.open')} onPress={() => foodRoutes.share(date)} />
      ) : null}
    </List>
  );
}
