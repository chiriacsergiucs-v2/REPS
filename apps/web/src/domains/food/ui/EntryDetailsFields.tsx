// The optional meal and time of a food entry on the entry forms (Task 204; F-103 slot, F-036 time; ADR-036). The meal
// names are the owner's slots; a failed read offers a retry and the form still saves without a meal.
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tSlot } from '@reps/i18n/w4food';
import { readOrSeedMealSlots, type EntryDetailsDraft, type FoodMealSlots, type MealSlot } from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import { Button, ChoiceGroup, readFailureText, TextField } from '../../../ui-kit/index.ts';

export interface EntryDetailsFieldsProps {
  accountId: AccountId;
  online: boolean;
  value: EntryDetailsDraft;
  onChange(value: EntryDetailsDraft): void;
  readOnly: boolean;
  timeError: string | undefined;
}

const NONE = 'none';

export function EntryDetailsFields(
  props: EntryDetailsFieldsProps & { mealSlots: FoodMealSlots; showTime: boolean },
): ReactElement {
  const { mealSlots, accountId, online, value, onChange, readOnly, timeError, showTime } = props;
  const [slots, setSlots] = useState<MealSlot[] | null>(null);
  const [failed, setFailed] = useState<{ kind: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void readOrSeedMealSlots(mealSlots, accountId).then((found) => {
      if (!live) return;
      setFailed(found.ok ? null : found.error);
      if (found.ok) setSlots(found.value);
    });
    return () => {
      live = false;
    };
  }, [mealSlots, accountId, attempt, online]);

  const gone = slots !== null && value.mealSlotId !== null && !slots.some((slot) => slot.id === value.mealSlotId);
  return (
    <>
      {slots ? (
        <ChoiceGroup
          legend={tSlot('food.meals.slot')}
          appearance="radios"
          value={value.mealSlotId ?? NONE}
          disabled={readOnly}
          options={[
            { value: NONE, label: tSlot('food.meals.slotNone') },
            ...slots.map((slot) => ({ value: slot.id as string, label: slot.label })),
          ]}
          onChange={(next) => onChange({ ...value, mealSlotId: slots.find((slot) => slot.id === next)?.id ?? null })}
          {...(gone ? { error: tSlot('food.meals.slotUnknown') } : {})}
        />
      ) : null}
      {failed && failed.kind !== 'offline' ? (
        <div>
          <p role="alert">{failed.kind === 'consent_required' ? t('consent.required') : readFailureText(failed)}</p>
          <Button variant="secondary" onPress={() => setAttempt((n) => n + 1)}>
            {t('action.retry')}
          </Button>
        </div>
      ) : null}
      {showTime ? (
        <TextField
          label={tSlot('food.entry.time')}
          type="time"
          value={value.time}
          readOnly={readOnly}
          onChange={(time) => onChange({ ...value, time })}
          {...(timeError ? { error: timeError } : {})}
        />
      ) : null}
    </>
  );
}
