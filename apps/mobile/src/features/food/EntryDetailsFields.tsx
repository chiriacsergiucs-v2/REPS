// The optional meal and time of a food entry on the native entry forms (Task 204; F-103 slot, F-036 time; web:
// food/ui/EntryDetailsFields.tsx). A failed read of the slots offers a retry; the form still saves without a meal.
import { RetryBlock } from '../RetryBlock.tsx';
import { t } from '@reps/i18n';
import { tSlot } from '@reps/i18n/w4food';
import { foodMealSlots, readOrSeedMealSlots, type EntryDetailsDraft, type MealSlot } from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import { Button, ChoiceGroup } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { DateField } from '../DateField.tsx';
import { FEATURE_F_036 } from '../feature-constants.ts';
import { readFailureText } from '../read-failure.ts';

const NONE = 'none';

export function EntryDetailsFields(props: {
  accountId: AccountId;
  online: boolean;
  value: EntryDetailsDraft;
  onChange: (value: EntryDetailsDraft) => void;
  disabled: boolean;
  timeError: string | undefined;
  /** The chosen meal's name, for the add button; null with none chosen. */
  onMealLabel?: (label: string | null) => void;
}) {
  const { accountId, online, value, onChange, disabled, timeError, onMealLabel } = props;
  const [slots, setSlots] = useState<MealSlot[] | null>(null);
  const [failed, setFailed] = useState<{ kind: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void readOrSeedMealSlots(foodMealSlots, accountId).then((found) => {
      if (!live) return;
      setFailed(found.ok ? null : found.error);
      if (found.ok) setSlots(found.value);
    });
    return () => {
      live = false;
    };
  }, [accountId, attempt, online]);

  const mealLabel = slots?.find((slot) => slot.id === value.mealSlotId)?.label ?? null;
  useEffect(() => onMealLabel?.(mealLabel), [mealLabel, onMealLabel]);

  const gone = slots !== null && value.mealSlotId !== null && !slots.some((slot) => slot.id === value.mealSlotId);
  return (
    <>
      {slots ? (
        <ChoiceGroup
          layout="chips"
          legend={tSlot('food.meals.slot')}
          value={value.mealSlotId ?? NONE}
          disabled={disabled}
          options={[
            { value: NONE, label: tSlot('food.meals.slotNone') },
            ...slots.map((slot) => ({ value: slot.id as string, label: slot.label })),
          ]}
          onChange={(next) => onChange({ ...value, mealSlotId: slots.find((slot) => slot.id === next)?.id ?? null })}
          {...(gone ? { errorText: tSlot('food.meals.slotUnknown') } : {})}
        />
      ) : null}
      {failed && failed.kind !== 'offline' ? (
        <RetryBlock
          text={failed.kind === 'consent_required' ? t('consent.required') : readFailureText(failed)}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : null}
      {FEATURE_F_036 ? (
        <>
          <DateField
            label={tSlot('food.entry.time')}
            mode="time"
            initial="12:00"
            value={value.time}
            disabled={disabled}
            onChange={(time) => onChange({ ...value, time })}
            {...(timeError ? { errorText: timeError } : {})}
          />
          {value.time ? (
            <Button
              variant="secondary"
              label={tSlot('food.entry.time.clear')}
              disabled={disabled}
              onPress={() => onChange({ ...value, time: '' })}
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}
