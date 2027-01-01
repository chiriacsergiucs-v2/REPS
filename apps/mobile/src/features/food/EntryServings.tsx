// The measured servings of the own food a logged entry was made from (web: food/ui/EntryServings.tsx; F-030): the same
// controls as on Alimente proprii. Nothing shows once that food is deleted.
import { foodPersonalFoods, foodServings } from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import { Surface, useTheme } from '@reps/ui-native';
import { useCallback } from 'react';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { LogServing } from './LogServing.tsx';
import { ServingControls } from './ServingControls.tsx';

export function EntryServings(props: {
  foodId: Uuid;
  accountId: AccountId;
  online: boolean;
  today: CivilDate;
  zone: IanaZone;
}) {
  const { foodId, accountId, online } = props;
  const theme = useTheme();
  const readFoods = useCallback(() => foodPersonalFoods.listPersonalFoods({ accountId }), [accountId]);
  const [foods, reloadFoods] = useLoad(readFoods);
  const readServings = useCallback(() => foodServings.listServings({ accountId }), [accountId]);
  const [rows, reloadRows] = useLoad(readServings);
  if (foods.status === 'error') return <RetryBlock error={foods.error} onRetry={reloadFoods} />;
  if (rows.status === 'error') return <RetryBlock error={rows.error} onRetry={reloadRows} />;
  if (foods.status === 'loading' || rows.status === 'loading') return <LoadingLine />;
  const food = foods.value.find((item) => item.id === foodId);
  if (!food) return null;
  return (
    <Surface style={{ gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
      <ServingControls
        food={food}
        list={rows.value.filter((row) => row.foodId === foodId)}
        accountId={accountId}
        online={online}
        onSaved={reloadRows}
        renderLog={(serving) => <LogServing {...props} food={food} serving={serving} />}
      />
    </Surface>
  );
}
