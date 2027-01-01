// The meal of one saved entry (Task 231; F-103 Meal category reassignment; ADR-036): the owner picks one of the meal
// slots, or none, and saves. The save is the entry revision (C-FO-02) with every stored input unchanged, so no total
// moves. A first use seeds the slots. Offline or a failed read of the slots: nothing is offered or sent (ADR-010).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tSlot, type W4FoodKey } from '@reps/i18n/w4food';
import { pendingKey, runWithPending } from '@reps/backend';
import {
  readOrSeedMealSlots,
  slotRevision,
  validateMealSlot,
  type FoodEntry,
  type FoodMealSlots,
  type MealSlot,
} from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { Button, ChoiceGroup, readFailureText, ReadError } from '../../../ui-kit/index.ts';
import { commandMessage, type FoodContext } from './shared.ts';

export interface MealSlotPickerProps extends FoodContext {
  mealSlots: FoodMealSlots;
  entry: FoodEntry;
  /** The entry as the server holds it after a save, or the current one after a stale revision. */
  onEntry(entry: FoodEntry): void;
  /** The saved meal's name, for the entry's summary line. */
  onMealLabel?(label: string | null): void;
}

const NONE = 'none';

type Load = { kind: 'loading' } | { kind: 'ready'; slots: MealSlot[] } | { kind: 'error'; error: { kind: string } };

export function MealSlotPicker(props: MealSlotPickerProps): ReactElement | null {
  const { data, mealSlots, accountId, online, entry, onEntry, onMealLabel } = props;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  // A read that failed offline runs again when the connection is back.
  const failedOffline = load.kind === 'error' && load.error.kind === 'offline';
  const [wasOnline, setWasOnline] = useState(online);
  if (wasOnline !== online) {
    setWasOnline(online);
    if (online && failedOffline) setAttempt(attempt + 1);
  }

  useEffect(() => {
    let live = true;
    void readOrSeedMealSlots(mealSlots, accountId).then((found) => {
      if (!live) return;
      setLoad(found.ok ? { kind: 'ready', slots: found.value } : { kind: 'error', error: found.error });
    });
    return () => {
      live = false;
    };
  }, [mealSlots, accountId, attempt]);

  const mealLabel =
    load.kind === 'ready' ? (load.slots.find((slot) => slot.id === entry.mealSlotId)?.label ?? null) : null;
  useEffect(() => onMealLabel?.(mealLabel), [mealLabel, onMealLabel]);

  if (load.kind === 'loading') return null;
  if (load.kind === 'error') {
    return <ReadError text={readFailureText(load.error)} onRetry={() => setAttempt((n) => n + 1)} />;
  }

  const value = picked ?? entry.mealSlotId ?? NONE;
  const fail = (key: W4FoodKey) => setMessage({ tone: 'error', text: tSlot(key) });
  const save = async (): Promise<void> => {
    if (inFlight.current) return;
    setMessage(null);
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    const checked = validateMealSlot(value === NONE ? null : (value as Uuid), load.slots);
    if (!checked.ok) {
      setPicked(null);
      setAttempt((n) => n + 1);
      return fail('food.meals.slotUnknown');
    }
    // The meal it already has: nothing to write.
    if (checked.value === (entry.mealSlotId ?? null)) return setPicked(null);
    inFlight.current = true;
    setBusy(true);
    const revise = { entryId: entry.id, baseRevision: entry.revision, input: slotRevision(entry, checked.value) };
    const done = await runWithPending(
      pendingKey(accountId, 'food_revise_entry', entry.id, 'slot'),
      revise,
      (operationId) => data.reviseFoodEntry(revise, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (done.ok) {
      setPicked(null);
      onEntry(done.value);
      return setMessage({ tone: 'ok', text: tSlot('food.meals.slotSaved') });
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
    <div>
      <ChoiceGroup
        legend={tSlot('food.meals.slot')}
        disabled={busy}
        value={value}
        options={[
          { value: NONE, label: tSlot('food.meals.slotNone') },
          ...load.slots.map((slot) => ({ value: slot.id as string, label: slot.label })),
        ]}
        onChange={(next) => {
          setMessage(null);
          setPicked(next);
        }}
      />
      <Button variant="secondary" busy={busy} onPress={() => void save()}>
        {tSlot('food.meals.slotSave')}
      </Button>
      {/* Both regions stay mounted so a new message is announced. */}
      <p role="status">{message?.tone === 'ok' ? message.text : ''}</p>
      <p role="alert" className="field__error">
        {message?.tone === 'error' ? message.text : ''}
      </p>
    </div>
  );
}
