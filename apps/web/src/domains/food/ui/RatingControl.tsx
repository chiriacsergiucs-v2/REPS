// The taste rating of a logged food (Task 268, F-104; Question 118): five labelled radio buttons, the owner's own and
// seen by nobody else. Choosing a value saves it at once, one save after the other so the last choice wins; a failed
// save shows its typed message and a retry (QG-15).
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import { RATING_VALUES, type FoodError, type FoodRatings, type FoodReference, type Rating } from '@reps/domain-food';
import { t, type MessageKey } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { AccountId } from '@reps/shared/ids';
import { Button, ChoiceGroup, LoadingState, readFailureText, useLoad } from '../../../ui-kit/index.ts';
import { commandMessage } from './shared.ts';

export interface RatingControlProps {
  ratings: FoodRatings;
  accountId: AccountId;
  online: boolean;
  reference: FoodReference;
}

type Save = { kind: 'idle' } | { kind: 'saved' } | { kind: 'error'; message: MessageKey };

export function RatingControl({ ratings, accountId, online, reference }: RatingControlProps): ReactElement {
  const id = 'catalogProductId' in reference ? reference.catalogProductId : reference.personalFoodId;
  const catalog = 'catalogProductId' in reference;
  const read = useCallback(
    () => ratings.getRating({ accountId, reference: catalog ? { catalogProductId: id } : { personalFoodId: id } }),
    [ratings, accountId, catalog, id],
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
    queue.current = queue.current.then(async () => {
      const input = { reference, rating };
      const result = await runWithPending(pendingKey(accountId, 'food_set_rating', id), input, (operationId) =>
        ratings.setRating(input, { operationId, accountId }),
      );
      if (request !== newest.current) return;
      setSave(
        result.ok
          ? { kind: 'saved' }
          : { kind: 'error', message: commandMessage(result.error as CommandError<FoodError>) },
      );
    });
  };

  if (load.status === 'loading') return <LoadingState rows={1} />;
  if (load.status === 'error') {
    return (
      <div>
        <p role="alert">{readFailureText(load.error)}</p>
        <Button variant="secondary" onPress={reload}>
          {t('action.retry')}
        </Button>
      </div>
    );
  }
  const value = chosen ?? load.value;
  return (
    <div>
      <ChoiceGroup
        legend={tFoodMarks('food.rating.label')}
        value={value === null ? null : String(value)}
        options={RATING_VALUES.map((v) => ({
          value: String(v),
          label: tFoodMarks('food.rating.value', { value: String(v) }),
        }))}
        onChange={(next) => choose(Number(next) as Rating)}
      />
      <p className="food__meta">{tFoodMarks('food.rating.hint')}</p>
      {save.kind === 'saved' ? <p role="status">{tFoodMarks('food.rating.saved')}</p> : null}
      {save.kind === 'error' && value !== null ? (
        <div>
          <p role="alert" className="field__error">
            {t(save.message)}
          </p>
          <Button variant="secondary" onPress={() => choose(value)}>
            {t('action.retry')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
