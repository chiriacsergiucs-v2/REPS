// The "Favorite" and "Create" tabs of the add screen (Watercolor design, F-008 and F-099): the marked foods and the own
// foods. A catalog favourite fills the form, as a search result does; an own food is logged with its amount.
import { useCallback, type ReactElement } from 'react';
import type { CatalogProduct, FoodFavourites, FoodPersonalFoods } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { Uuid } from '@reps/shared/ids';
import {
  Button,
  EmptyState,
  LoadingState,
  ReadError,
  readFailureText,
  uniqueNames,
  useLoad,
} from '../../../ui-kit/index.ts';
import { LogAmount, personalLogSource } from './LogAmount.tsx';
import { BASIS_KEY, energyText, type FoodContext } from './shared.ts';

export function MyFoodsTab(
  props: FoodContext & {
    kind: 'favorite' | 'own';
    personalFoods?: FoodPersonalFoods | undefined;
    favourites?: FoodFavourites | undefined;
    meal: Uuid | null;
    onPick(product: CatalogProduct): void;
  },
): ReactElement {
  const { kind, personalFoods, favourites, accountId, meal, onPick } = props;
  const read = useCallback(async () => {
    const own = personalFoods ? await personalFoods.listPersonalFoods({ accountId }) : undefined;
    if (own && !own.ok) return own;
    const marks = kind === 'favorite' && favourites ? await favourites.listFavourites({ accountId }) : undefined;
    if (marks && !marks.ok) return marks;
    return { ok: true as const, value: { foods: own?.value ?? [], marks: marks?.value ?? [] } };
  }, [kind, personalFoods, favourites, accountId]);
  const [load, reload] = useLoad(read);
  if (load.status === 'loading') return <LoadingState rows={3} />;
  if (load.status === 'error') return <ReadError text={readFailureText(load.error)} onRetry={reload} />;

  const { foods, marks } = load.value;
  const marked = new Set(marks.map((mark) => mark.personalFoodId));
  const shown = kind === 'own' ? foods : foods.filter((food) => marked.has(food.id));
  const products = marks.flatMap((mark) => (mark.product ? [mark.product] : []));
  if (shown.length === 0 && products.length === 0) {
    return <EmptyState text={kind === 'own' ? t('food.personal.empty') : tFoodMarks('food.favourite.none')} />;
  }
  const names = uniqueNames(products.map((product) => product.name));
  return (
    <ul className="food__list card">
      {products.map((product, index) => (
        <li key={product.id}>
          <Button
            variant="text"
            icon="star"
            accessibleName={names[index] ?? product.name}
            onPress={() => onPick(product)}
          >
            {product.name}
          </Button>
        </li>
      ))}
      {shown.map((food) => (
        <li key={food.id}>
          <span className="food__entry-text">{food.name}</span>
          <span className="food__meta">
            {t('food.personal.rowMeta', {
              energy: energyText(food.energyValue, food.energyUnit),
              basis: t(BASIS_KEY[food.basis]),
            })}
          </span>
          <LogAmount sourceId={food.id} ctx={props} source={personalLogSource(food)} meal={meal} />
        </li>
      ))}
    </ul>
  );
}
