// The favourite star (Task 259, F-008): its accessible name says what a press does and for which food. A failed save
// shows its typed message next to the star and keeps the stored state, never a silent revert (QG-15). `EntryFavourite`
// is the star of a logged catalog food, which reads its own state.
import { useCallback, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import type { FoodError, FoodFavourites, FoodReference } from '@reps/domain-food';
import { t, type MessageKey } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { AccountId } from '@reps/shared/ids';
import { Button, readFailureText, useLoad } from '../../../ui-kit/index.ts';
import { commandMessage } from './shared.ts';

export interface FavouriteStarProps {
  favourites: Pick<FoodFavourites, 'setFavourite'>;
  accountId: AccountId;
  online: boolean;
  reference: FoodReference;
  name: string;
  on: boolean;
  onChange(on: boolean): void;
}

export function FavouriteStar(props: FavouriteStarProps): ReactElement {
  const { favourites, accountId, online, reference, name, on, onChange } = props;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<MessageKey | null>(null);
  const label = tFoodMarks(on ? 'food.favourite.remove' : 'food.favourite.add', { name });

  const toggle = async () => {
    setMessage(null);
    if (!online) return setMessage('error.offlineWrite');
    setBusy(true);
    const input = { reference, on: !on };
    const id = 'catalogProductId' in reference ? reference.catalogProductId : reference.personalFoodId;
    const result = await runWithPending(pendingKey(accountId, 'food_set_favourite', id), input, (operationId) =>
      favourites.setFavourite(input, { operationId, accountId }),
    );
    setBusy(false);
    if (result.ok) onChange(result.value.on);
    else setMessage(commandMessage(result.error as CommandError<FoodError>));
  };

  return (
    <>
      <button
        type="button"
        className="btn btn--text"
        aria-label={label}
        aria-busy={busy || undefined}
        aria-disabled={busy || undefined}
        onClick={() => {
          if (!busy) void toggle();
        }}
      >
        <span aria-hidden="true">{on ? '★' : '☆'}</span>
      </button>
      {message ? (
        <p role="alert" className="field__error">
          {t(message)}
        </p>
      ) : null}
    </>
  );
}

export interface EntryFavouriteProps {
  favourites: FoodFavourites;
  accountId: AccountId;
  online: boolean;
  reference: FoodReference;
  name: string;
}

export function EntryFavourite(props: EntryFavouriteProps): ReactElement | null {
  const { favourites, accountId, reference } = props;
  const catalog = 'catalogProductId' in reference ? reference.catalogProductId : null;
  const read = useCallback(() => favourites.listFavourites({ accountId }), [favourites, accountId]);
  const [load, reload] = useLoad(read);
  const [saved, setSaved] = useState<boolean | null>(null);
  if (load.status === 'loading') return null;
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
  const on = saved ?? load.value.some((f) => catalog !== null && f.catalogProductId === catalog);
  return (
    <div className="food__row">
      <FavouriteStar {...props} on={on} onChange={setSaved} />
    </div>
  );
}
