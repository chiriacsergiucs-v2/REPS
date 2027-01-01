// The "Favorite" and "Create" tabs of the add screen (web: food/ui/MyFoodsTab.tsx; Watercolor design, F-008 and F-099):
// the marked foods and the own foods. A catalog favourite fills the form, as a search result does; an own food is logged
// with its amount.
import { foodFavourites, foodPersonalFoods, type CatalogProduct } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import { AppText, Button, Surface, useTheme } from '@reps/ui-native';
import { useCallback } from 'react';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { FEATURE_F_008, FEATURE_F_099 } from '../feature-constants.ts';
import { LogOwnFood } from './LogServing.tsx';
import { BASIS_KEY, energyText } from './shared.ts';

export function MyFoodsTab(props: {
  kind: 'favorite' | 'own';
  accountId: AccountId;
  online: boolean;
  today: CivilDate;
  zone: IanaZone;
  meal: Uuid | null;
  onPick: (product: CatalogProduct) => void;
}) {
  const { kind, accountId, onPick } = props;
  const theme = useTheme();
  const read = useCallback(async () => {
    const own = FEATURE_F_099 ? await foodPersonalFoods.listPersonalFoods({ accountId }) : undefined;
    if (own && !own.ok) return own;
    const marks = kind === 'favorite' && FEATURE_F_008 ? await foodFavourites.listFavourites({ accountId }) : undefined;
    if (marks && !marks.ok) return marks;
    return { ok: true as const, value: { foods: own?.value ?? [], marks: marks?.value ?? [] } };
  }, [kind, accountId]);
  const [load, reload] = useLoad(read);
  if (load.status === 'loading') return <LoadingLine />;
  if (load.status === 'error') return <RetryBlock error={load.error} onRetry={reload} />;

  const { foods, marks } = load.value;
  const marked = new Set(marks.map((mark) => mark.personalFoodId));
  const shown = kind === 'own' ? foods : foods.filter((food) => marked.has(food.id));
  const products = marks.flatMap((mark) => (mark.product ? [mark.product] : []));
  if (shown.length === 0 && products.length === 0) {
    return (
      <AppText color="muted">{kind === 'own' ? t('food.personal.empty') : tFoodMarks('food.favourite.none')}</AppText>
    );
  }
  return (
    <>
      {products.map((product) => (
        <Button key={product.id} variant="secondary" icon="star" label={product.name} onPress={() => onPick(product)} />
      ))}
      {shown.map((food) => (
        <Surface key={food.id} style={{ gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
          <AppText>{food.name}</AppText>
          <AppText variant="caption" color="muted">
            {t('food.personal.rowMeta', {
              energy: energyText(food.energyValue, food.energyUnit),
              basis: t(BASIS_KEY[food.basis]),
            })}
          </AppText>
          <LogOwnFood {...props} food={food} />
        </Surface>
      ))}
    </>
  );
}
