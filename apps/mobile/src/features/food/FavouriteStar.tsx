// The favourite star on the phone (Task 259, F-008; web: food/ui/FavouriteStar.tsx): its name says what a press does
// and for which food. A failed save shows its typed message and keeps the stored state, never a silent revert (QG-15).
import { foodFavourites, type FoodError, type FoodReference } from '@reps/domain-food';
import { t, type MessageKey } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { Button, StatusBanner } from '@reps/ui-native';
import { useCallback, useState } from 'react';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { useLoad } from '../useLoad.ts';
import { commandMessage } from './shared.ts';

export function FavouriteStar(props: {
  accountId: AccountId;
  online: boolean;
  reference: FoodReference;
  name: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const { accountId, online, reference, name, on, onChange } = props;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<MessageKey | null>(null);

  const toggle = async () => {
    setMessage(null);
    if (!online) return setMessage('error.offlineWrite');
    setBusy(true);
    const input = { reference, on: !on };
    const id = 'catalogProductId' in reference ? reference.catalogProductId : reference.personalFoodId;
    const result = await runWithPending(pendingKey(accountId, 'food_set_favourite', id), input, (operationId) =>
      foodFavourites.setFavourite(input, { operationId, accountId }),
    );
    setBusy(false);
    if (result.ok) onChange(result.value.on);
    else setMessage(commandMessage(result.error as CommandError<FoodError>));
  };

  return (
    <>
      <Button
        variant="secondary"
        label={on ? '★' : '☆'}
        accessibilityLabel={tFoodMarks(on ? 'food.favourite.remove' : 'food.favourite.add', { name })}
        selected={on}
        disabled={busy}
        onPress={() => void toggle()}
      />
      {message ? <StatusBanner tone="error" message={t(message)} /> : null}
    </>
  );
}

/** The star of a logged catalog food, which reads its own state. */
export function EntryFavourite(props: { accountId: AccountId; online: boolean; productId: Uuid; name: string }) {
  const { accountId, online, productId, name } = props;
  const read = useCallback(() => foodFavourites.listFavourites({ accountId }), [accountId]);
  const [load, reload] = useLoad(read);
  const [saved, setSaved] = useState<boolean | null>(null);
  if (load.status === 'loading') return null;
  if (load.status === 'error') return <RetryBlock error={load.error} onRetry={reload} />;
  return (
    <FavouriteStar
      accountId={accountId}
      online={online}
      reference={{ catalogProductId: productId }}
      name={name}
      on={saved ?? load.value.some((f) => f.catalogProductId === productId)}
      onChange={setSaved}
    />
  );
}
