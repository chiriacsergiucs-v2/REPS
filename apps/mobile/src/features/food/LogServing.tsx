// Logs one named serving of a personal food (web: food/ui/LogAmount.tsx `LogServing`; Task 194): an ordinary entry of
// today that names the food, with the serving's grams as its portion, so its energy equals typing those grams. One held
// operation id per log; an unconfirmed answer resends it (ADR-010).
import { t, type MessageKey } from '@reps/i18n';
import {
  foodData,
  validateFoodEntryInput,
  type FoodEntryInput,
  type FoodError,
  type PersonalFood,
  type Serving,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import { Button } from '@reps/ui-native';
import { pendingKey, type CommandError } from '../../platform/journal.ts';
import { baseCommandMessage } from './forms.ts';
import { NoteLine } from './NoteLine.tsx';
import { useHeldCommand } from './use-held-command.ts';

const failMessage = (error: CommandError<FoodError>): MessageKey => baseCommandMessage(error) ?? 'error.generic';

export function LogServing(props: {
  food: PersonalFood;
  serving: Serving;
  accountId: AccountId;
  online: boolean;
  today: CivilDate;
  zone: IanaZone;
}) {
  const { food, serving, accountId, online, today, zone } = props;
  const { message, setMessage, busy, unconfirmed, submit } = useHeldCommand<FoodEntryInput, FoodError>({
    key: pendingKey(accountId, 'food_save_entry', serving.id, today),
    send: (input, operationId) => foodData.saveFoodEntry(input, { operationId, accountId }),
    failMessage,
    savedKey: 'food.saved',
    onSaved: () => {},
  });

  const checkedInput = (): FoodEntryInput | null => {
    const checked = validateFoodEntryInput({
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
      route: 'manual',
      preparationState: 'not_stated',
      weighedPrepared: false,
      portionQuantity: serving.grams,
      portionMeasure: null,
      journalDate: today,
      entryZone: zone,
      copiedFrom: null,
    });
    if (!checked.ok) {
      setMessage({ tone: 'error', text: t('error.generic') });
      return null;
    }
    if (!online) {
      setMessage({ tone: 'error', text: t('error.offlineWrite') });
      return null;
    }
    return checked.value;
  };

  const label = unconfirmed ? t('action.retry') : t('food.form.save');
  return (
    <>
      <NoteLine note={message} />
      <Button
        variant="secondary"
        label={label}
        accessibilityLabel={t('a11y.itemAction', { action: label, item: `${food.name}, ${serving.name}` })}
        disabled={busy}
        onPress={() => submit(checkedInput)}
      />
    </>
  );
}
