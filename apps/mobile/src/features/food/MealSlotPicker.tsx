// The meal of one saved entry (Task 231; F-103; web: food/ui/MealSlotPicker.tsx): pick one of the owner's slots, or none,
// and save with the entry revision, every stored input unchanged. Offline nothing is sent (D-345, ADR-010).
import { RetryBlock } from '../RetryBlock.tsx';
import { t } from '@reps/i18n';
import { tSlot, type W4FoodKey } from '@reps/i18n/w4food';
import {
  foodData,
  foodMealSlots,
  readOrSeedMealSlots,
  slotRevision,
  validateMealSlot,
  type FoodEntry,
  type MealSlot,
} from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { Button, ChoiceGroup, StatusBanner } from '@reps/ui-native';
import { useEffect, useRef, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { commandMessage } from './shared.ts';

const NONE = 'none';

export function MealSlotPicker(props: {
  accountId: AccountId;
  online: boolean;
  entry: FoodEntry;
  onEntry: (entry: FoodEntry) => void;
  /** The saved meal's name, for the entry's summary line. */
  onMealLabel?: (label: string | null) => void;
}) {
  const { accountId, online, entry, onEntry, onMealLabel } = props;
  const [slots, setSlots] = useState<MealSlot[] | null>(null);
  const [failed, setFailed] = useState<{ kind: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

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
  }, [accountId, attempt]);

  const mealLabel = slots?.find((slot) => slot.id === entry.mealSlotId)?.label ?? null;
  useEffect(() => onMealLabel?.(mealLabel), [mealLabel, onMealLabel]);

  if (failed) {
    return <RetryBlock error={failed} onRetry={() => setAttempt((n) => n + 1)} />;
  }
  if (!slots) return null;

  const value = picked ?? entry.mealSlotId ?? NONE;
  const fail = (key: W4FoodKey) => setMessage({ tone: 'error', text: tSlot(key) });
  const save = async (): Promise<void> => {
    if (inFlight.current) return;
    setMessage(null);
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    const checked = validateMealSlot(value === NONE ? null : (value as Uuid), slots);
    if (!checked.ok) {
      setPicked(null);
      setAttempt((n) => n + 1);
      return fail('food.meals.slotUnknown');
    }
    // The meal it already has: nothing to write.
    if (checked.value === (entry.mealSlotId ?? null)) return setPicked(null);
    inFlight.current = true;
    setSaving(true);
    const revise = { entryId: entry.id, baseRevision: entry.revision, input: slotRevision(entry, checked.value) };
    const done = await runWithPending(
      pendingKey(accountId, 'food_revise_entry', entry.id, 'slot'),
      revise,
      (operationId) => foodData.reviseFoodEntry(revise, { operationId, accountId }),
    );
    inFlight.current = false;
    setSaving(false);
    if (done.ok) {
      setPicked(null);
      onEntry(done.value);
      return setMessage({ tone: 'info', text: tSlot('food.meals.slotSaved') });
    }
    const error = done.error;
    if (error.kind === 'stale_revision') {
      setPicked(null);
      onEntry(error.current);
      return fail('food.meals.slotStale');
    }
    if (error.kind === 'invalid' && error.field === 'mealSlotId') {
      setPicked(null);
      setAttempt((n) => n + 1);
      return fail('food.meals.slotUnknown');
    }
    setMessage({ tone: 'error', text: t(commandMessage(error)) });
  };

  return (
    <>
      <ChoiceGroup
        legend={tSlot('food.meals.slot')}
        value={value}
        disabled={saving}
        options={[
          { value: NONE, label: tSlot('food.meals.slotNone') },
          ...slots.map((slot) => ({ value: slot.id as string, label: slot.label })),
        ]}
        onChange={(next) => {
          setMessage(null);
          setPicked(next);
        }}
      />
      <Button variant="secondary" label={tSlot('food.meals.slotSave')} disabled={saving} onPress={() => void save()} />
      {message ? <StatusBanner tone={message.tone} message={message.text} /> : null}
    </>
  );
}
