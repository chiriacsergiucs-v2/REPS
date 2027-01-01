// Logs a chosen amount of an own food or recipe as an ordinary entry of today that names it (Task 145, ADR-051). The
// entry keeps its own values, so a later edit of the food or recipe changes no entry.
import { useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { pendingKey, runWithPending } from '@reps/backend';
import { validateFoodEntryInput, type LabelEntryDraft } from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';
import type { PersonalFood } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { Button, NumberField, useFocusRefusal, useToast } from '../../../ui-kit/index.ts';
import { commandMessage, type FoodContext } from './shared.ts';

/** The values of the food or recipe the entry is made from, and which one it is. */
export type LogSource = Pick<
  LabelEntryDraft,
  'foodName' | 'labelEnergyValue' | 'energyUnit' | 'basis' | 'macros' | 'personalFoodId' | 'recipeId'
> & { foodName: string; basis: 'per_100_g' | 'per_100_ml' };

export const personalLogSource = (food: PersonalFood): LogSource => ({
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

/** The one way an entry is made from a source and an amount of it, with the command held across a retry. */
function useLogPortion(
  source: LogSource,
  sourceId: Uuid,
  ctx: FoodContext,
  onLogged?: () => void,
  onRefused?: () => void,
  meal?: Uuid | null,
) {
  const { data, accountId, today, zone, online } = ctx;
  /** `field` marks a refusal of the typed amount; any other failure is not the field's. */
  const [error, setError] = useState<{ text: string; field?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const toast = useToast();

  const log = async (amount: string): Promise<void> => {
    if (inFlight.current) return;
    const checked = validateFoodEntryInput({
      ...source,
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
      if (!portion) return setError({ text: t('error.generic') });
      setError({ text: t('food.personal.portionQuantity.positive'), field: true });
      return onRefused?.();
    }
    if (!online) return setError({ text: t('error.offlineWrite') });
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const input = { ...checked.value, ...(meal ? { mealSlotId: meal } : {}) };
    const done = await runWithPending(pendingKey(accountId, 'food_save_entry', sourceId, today), input, (operationId) =>
      data.saveFoodEntry(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) return setError({ text: t(commandMessage(done.error)) });
    toast.show({ tone: 'ok', text: t('food.saved') });
    onLogged?.();
  };

  return { log, busy, error, setError };
}

export function LogAmount({
  source,
  sourceId,
  ctx,
  onLogged,
  meal,
}: {
  source: LogSource;
  sourceId: Uuid;
  ctx: FoodContext;
  onLogged?: () => void;
  /** The meal the entry is logged to, when one was chosen. */
  meal?: Uuid | null;
}): ReactElement {
  const [amount, setAmount] = useState('');
  const [box, refused] = useFocusRefusal<HTMLFormElement>();
  const { log, busy, error, setError } = useLogPortion(
    source,
    sourceId,
    ctx,
    () => {
      setAmount('');
      onLogged?.();
    },
    refused,
    meal,
  );
  const fieldId = `log-${sourceId}`;

  return (
    <form
      ref={box}
      noValidate
      className="food__row"
      aria-label={source.foodName}
      onSubmit={(event) => {
        event.preventDefault();
        void log(amount);
      }}
    >
      <NumberField
        id={fieldId}
        label={t('food.detail.portion')}
        unitSuffix={t(source.basis === 'per_100_ml' ? 'food.measure.ml' : 'food.measure.g')}
        value={amount}
        onChange={(next) => {
          setAmount(next);
          setError(null);
        }}
        {...(error?.field ? { error: error.text } : {})}
      />
      <Button
        variant="secondary"
        type="submit"
        busy={busy}
        accessibleName={t('a11y.itemAction', { action: t('food.form.save'), item: source.foodName })}
      >
        {t('food.form.save')}
      </Button>
      <p {...(error && !error.field ? { role: 'alert' } : {})} aria-live="assertive" className="field__error">
        {error && !error.field ? error.text : null}
      </p>
    </form>
  );
}

/** Logs one named serving: the same entry as typing its grams of the food (Task 194, AC 1). */
export function LogServing({
  source,
  serving,
  ctx,
}: {
  source: LogSource;
  serving: { id: Uuid; name: string; grams: Decimal };
  ctx: FoodContext;
}): ReactElement {
  const { log, busy, error } = useLogPortion(source, serving.id, ctx);
  return (
    <>
      <Button
        variant="secondary"
        busy={busy}
        accessibleName={t('a11y.itemAction', {
          action: t('food.form.save'),
          item: `${source.foodName}, ${serving.name}`,
        })}
        onPress={() => void log(serving.grams)}
      >
        {t('food.form.save')}
      </Button>
      {error ? (
        <p role="alert" className="field__error">
          {error.text}
        </p>
      ) : null}
    </>
  );
}
