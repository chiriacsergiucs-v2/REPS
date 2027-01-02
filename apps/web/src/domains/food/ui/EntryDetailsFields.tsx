// The optional meal and time of a food entry on the entry forms (Task 204; F-103 slot, F-036 time; ADR-036). The meal
// names are the owner's slots; a failed read offers a retry and the form still saves without a meal.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tSlot } from '@reps/i18n/w4food';
import { readOrSeedMealSlots, type EntryDetailsDraft, type FoodMealSlots, type MealSlot } from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import { ChoiceGroup, readFailureText, TextField, ReadError } from '../../../ui-kit/index.ts';

export interface EntryDetailsFieldsProps {
  accountId: AccountId;
  online: boolean;
  value: EntryDetailsDraft;
  onChange(value: EntryDetailsDraft): void;
  readOnly: boolean;
  timeError: string | undefined;
  /** The chosen meal's name, for the add button; null with none chosen. */
  onMealLabel?(label: string | null): void;
}

const NONE = 'none';

export function EntryDetailsFields(
  props: EntryDetailsFieldsProps & { mealSlots: FoodMealSlots; showTime: boolean },
): ReactElement {
  const { mealSlots, accountId, online, value, onChange, readOnly, timeError, showTime, onMealLabel } = props;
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

  const mealLabel = slots?.find((slot) => slot.id === value.mealSlotId)?.label ?? null;
  useEffect(() => onMealLabel?.(mealLabel), [mealLabel, onMealLabel]);

  // The time sits above the add button (ADR-062): a refused one takes the focus, so the press is seen to do something.
  const timeField = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (timeError) timeField.current?.querySelector('input')?.focus();
  }, [timeError]);

  const gone = slots !== null && value.mealSlotId !== null && !slots.some((slot) => slot.id === value.mealSlotId);
  return (
    <>
      {slots ? (
        <ChoiceGroup
          appearance="chips"
          legend={tSlot('food.meals.slot')}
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
        <ReadError
          text={failed.kind === 'consent_required' ? t('consent.required') : readFailureText(failed)}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : null}
      {showTime ? (
        <div ref={timeField} className="food__time">
          <TextField
            label={tSlot('food.entry.time')}
            type="time"
            value={value.time}
            readOnly={readOnly}
            onChange={(time) => onChange({ ...value, time })}
            {...(timeError ? { error: timeError } : {})}
          />
        </div>
      ) : null}
    </>
  );
}
