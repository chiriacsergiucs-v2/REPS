// The entries of the day view to the screens of Task 896, each behind the constant of its web route.
import { t, type MessageKey } from '@reps/i18n';
import { tStory } from '@reps/i18n/w2food';
import type { CivilDate } from '@reps/shared/time';
import { Button } from '@reps/ui-native';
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
  FEATURE_F_117,
  FEATURE_F_118,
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
    <>
      {links.map((link) =>
        link.shown ? <Button key={link.key} variant="secondary" label={t(link.key)} onPress={link.open} /> : null,
      )}
      {FEATURE_F_099 ? (
        <Button variant="secondary" label={tRecipe('food.recipe.tab.recipes')} onPress={foodRoutes.recipes} />
      ) : null}
      {FEATURE_F_118 ? (
        <Button variant="secondary" label={tGrocery('food.grocery.title')} onPress={foodRoutes.grocery} />
      ) : null}
      {FEATURE_F_017 && FEATURE_F_137 ? (
        <Button variant="secondary" label={tStory('food.story.open')} onPress={() => foodRoutes.share(date)} />
      ) : null}
    </>
  );
}
