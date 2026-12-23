// The taste rating of a logged food on the phone (Task 268, F-104; web: food/ui/RatingControl.tsx): five labelled radio
// choices, saved at once, one save after the other so the last choice wins; a failed save shows its typed message.
import { foodRatings, RATING_VALUES, type FoodError, type FoodReference, type Rating } from '@reps/domain-food';
import { t, type MessageKey } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { AppText, Button, ChoiceGroup, StatusBanner } from '@reps/ui-native';
import { useCallback, useRef, useState } from 'react';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { commandMessage } from './shared.ts';

type Save = { kind: 'idle' } | { kind: 'saved' } | { kind: 'error'; message: MessageKey };

export function RatingControl(props: { accountId: AccountId; online: boolean; productId: Uuid }) {
  const { accountId, online, productId } = props;
  const read = useCallback(
    () => foodRatings.getRating({ accountId, reference: { catalogProductId: productId } }),
    [accountId, productId],
  );
  const [load, reload] = useLoad(read);
  const [chosen, setChosen] = useState<Rating | null>(null);
  const [save, setSave] = useState<Save>({ kind: 'idle' });
  const queue = useRef<Promise<void>>(Promise.resolve());
  const newest = useRef(0);

  const choose = (rating: Rating) => {
    setChosen(rating);
    const request = ++newest.current;
    if (!online) return setSave({ kind: 'error', message: 'error.offlineWrite' });
    setSave({ kind: 'idle' });
    const reference: FoodReference = { catalogProductId: productId };
    queue.current = queue.current.then(async () => {
      const input = { reference, rating };
      const result = await runWithPending(pendingKey(accountId, 'food_set_rating', productId), input, (operationId) =>
        foodRatings.setRating(input, { operationId, accountId }),
      );
      if (request !== newest.current) return;
      setSave(
        result.ok
          ? { kind: 'saved' }
          : { kind: 'error', message: commandMessage(result.error as CommandError<FoodError>) },
      );
    });
  };

  if (load.status === 'loading') return <LoadingLine />;
  if (load.status === 'error') return <RetryBlock error={load.error} onRetry={reload} />;
  const value = chosen ?? load.value;
  return (
    <>
      <ChoiceGroup
        legend={tFoodMarks('food.rating.label')}
        value={value === null ? null : String(value)}
        options={RATING_VALUES.map((v) => ({
          value: String(v),
          label: tFoodMarks('food.rating.value', { value: String(v) }),
        }))}
        onChange={(next) => choose(Number(next) as Rating)}
      />
      <AppText variant="caption" color="muted">
        {tFoodMarks('food.rating.hint')}
      </AppText>
      {save.kind === 'saved' ? <StatusBanner message={tFoodMarks('food.rating.saved')} /> : null}
      {save.kind === 'error' && value !== null ? (
        <>
          <StatusBanner tone="error" message={t(save.message)} />
          <Button variant="secondary" label={t('action.retry')} onPress={() => choose(value)} />
        </>
      ) : null}
    </>
  );
}
