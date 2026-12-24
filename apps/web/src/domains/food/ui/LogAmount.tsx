// Logs a chosen amount of an own food or recipe as an ordinary entry of today that names it (Task 145, ADR-051). The
// entry keeps its own values, so a later edit of the food or recipe changes no entry.
import { useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { pendingKey, runWithPending } from '@reps/backend';
import { validateFoodEntryInput, type LabelEntryDraft } from '@reps/domain-food/model';
import type { Uuid } from '@reps/shared/ids';
import { Button, NumberField, useToast } from '../../../ui-kit/index.ts';
import { commandMessage, type FoodContext } from './shared.ts';

/** The values of the food or recipe the entry is made from, and which one it is. */
export type LogSource = Pick<
  LabelEntryDraft,
  'foodName' | 'labelEnergyValue' | 'energyUnit' | 'basis' | 'macros' | 'personalFoodId' | 'recipeId'
> & { foodName: string; basis: 'per_100_g' | 'per_100_ml' };

export function LogAmount({
  source,
  sourceId,
  ctx,
  onLogged,
}: {
  source: LogSource;
  sourceId: Uuid;
  ctx: FoodContext;
  onLogged?: () => void;
}): ReactElement {
  const { data, accountId, today, zone, online } = ctx;
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const toast = useToast();
  const fieldId = `log-${sourceId}`;

  const log = async (): Promise<void> => {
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
      return setError(t(portion ? 'food.personal.portionQuantity.positive' : 'error.generic'));
    }
    if (!online) return setError(t('error.offlineWrite'));
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const input = checked.value;
    const done = await runWithPending(pendingKey(accountId, 'food_save_entry', sourceId, today), input, (operationId) =>
      data.saveFoodEntry(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) return setError(t(commandMessage(done.error)));
    setAmount('');
    toast.show({ tone: 'ok', text: t('food.saved') });
    onLogged?.();
  };

  return (
    <form
      noValidate
      className="food__row"
      aria-label={source.foodName}
      onSubmit={(event) => {
        event.preventDefault();
        void log();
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
        {...(error ? { error } : {})}
      />
      <Button
        variant="secondary"
        type="submit"
        busy={busy}
        accessibleName={t('a11y.itemAction', { action: t('food.form.save'), item: source.foodName })}
      >
        {t('food.form.save')}
      </Button>
    </form>
  );
}
