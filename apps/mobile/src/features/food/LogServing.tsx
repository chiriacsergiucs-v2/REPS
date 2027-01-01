// Logs one named serving of a personal food (web: food/ui/LogAmount.tsx `LogServing`; Task 194): an ordinary entry of
// today that names the food, with the serving's grams as its portion, so its energy equals typing those grams. One held
// operation id per log; an unconfirmed answer resends it (ADR-010). `LogAmount` logs a typed amount of the food, for the
// scan of an own code (F-028; web: food/ui/LogAmount.tsx `LogAmount`).
import { t, type MessageKey } from '@reps/i18n';
import {
  foodData,
  validateFoodEntryInput,
  type FoodEntryInput,
  type FoodError,
  type PersonalFood,
  type Serving,
} from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import { Button, TextField } from '@reps/ui-native';
import { useState } from 'react';
import { pendingKey, type CommandError } from '../../platform/journal.ts';
import { baseCommandMessage } from './forms.ts';
import { NoteLine } from './NoteLine.tsx';
import { useHeldCommand } from './use-held-command.ts';

const failMessage = (error: CommandError<FoodError>): MessageKey => baseCommandMessage(error) ?? 'error.generic';

const ownSource = (food: PersonalFood) => ({
  personalFoodId: food.id,
  foodName: food.name,
  basis: food.basis,
  energyUnit: food.energyUnit,
  labelEnergyValue: food.energyValue,
  macros: {
    ...(food.proteinPerBasis ? { proteinPerBasis: food.proteinPerBasis } : {}),
    ...(food.fatPerBasis ? { fatPerBasis: food.fatPerBasis } : {}),
    ...(food.carbohydratePerBasis ? { carbohydratePerBasis: food.carbohydratePerBasis } : {}),
  },
});

type LogProps = {
  food: PersonalFood;
  accountId: AccountId;
  online: boolean;
  today: CivilDate;
  zone: IanaZone;
  /** The meal the entry is logged to, when one was chosen. */
  meal?: Uuid | null;
};

/** The one way an entry is made from an own food and an amount of it; `sourceId` keys the held command. */
function useLogPortion(
  { food, accountId, online, today, zone, meal }: LogProps,
  sourceId: string,
  onSaved: () => void,
) {
  const held = useHeldCommand<FoodEntryInput, FoodError>({
    key: pendingKey(accountId, 'food_save_entry', sourceId, today, ...(meal ? [meal] : [])),
    send: (input, operationId) => foodData.saveFoodEntry(input, { operationId, accountId }),
    failMessage,
    savedKey: 'food.saved',
    onSaved,
  });
  const checkedInput = (amount: string): FoodEntryInput | null => {
    const checked = validateFoodEntryInput({
      ...ownSource(food),
      route: 'manual',
      preparationState: 'not_stated',
      weighedPrepared: false,
      portionQuantity: amount,
      portionMeasure: null,
      journalDate: today,
      entryZone: zone,
      copiedFrom: null,
    });
    if (!checked.ok) {
      const portion = checked.error.some((problem) => problem.field === 'portionQuantity');
      held.setMessage({
        tone: 'error',
        text: t(portion ? 'food.personal.portionQuantity.positive' : 'error.generic'),
      });
      return null;
    }
    if (!online) {
      held.setMessage({ tone: 'error', text: t('error.offlineWrite') });
      return null;
    }
    return { ...checked.value, ...(meal ? { mealSlotId: meal } : {}) };
  };
  return { ...held, checkedInput };
}

export function LogServing(props: LogProps & { serving: Serving }) {
  const { food, serving } = props;
  const { message, busy, unconfirmed, submit, checkedInput } = useLogPortion(props, serving.id, () => {});
  const label = unconfirmed ? t('action.retry') : t('food.form.save');
  return (
    <>
      <NoteLine note={message} />
      <Button
        variant="secondary"
        label={label}
        accessibilityLabel={t('a11y.itemAction', { action: label, item: `${food.name}, ${serving.name}` })}
        disabled={busy}
        onPress={() => submit(() => checkedInput(serving.grams))}
      />
    </>
  );
}

export function LogAmount(props: LogProps) {
  const { food } = props;
  const [amount, setAmount] = useState('');
  const { message, setMessage, busy, unconfirmed, submit, checkedInput } = useLogPortion(props, food.id, () =>
    setAmount(''),
  );
  const label = unconfirmed ? t('action.retry') : t('food.form.save');
  return (
    <>
      <TextField
        label={[t('food.detail.portion'), t(food.basis === 'per_100_ml' ? 'food.measure.ml' : 'food.measure.g')].join(
          ', ',
        )}
        value={amount}
        keyboardType="decimal-pad"
        editable={!busy && !unconfirmed}
        onChangeText={(next) => {
          setAmount(next);
          setMessage(null);
        }}
      />
      <NoteLine note={message} />
      <Button
        label={label}
        accessibilityLabel={t('a11y.itemAction', { action: label, item: food.name })}
        disabled={busy}
        onPress={() => submit(() => checkedInput(amount))}
      />
    </>
  );
}
