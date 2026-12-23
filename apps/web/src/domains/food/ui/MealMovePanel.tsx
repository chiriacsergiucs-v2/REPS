// Moving one entry of the day list to another meal (Task 204; F-103): the owner's slots as buttons. One revision with the
// entry's stored inputs unchanged (no total moves), one operation id until a definitive answer; the meal it already has
// writes nothing and offline sends nothing (ADR-010).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tSlot } from '@reps/i18n/w4food';
import { pendingKey, runWithPending } from '@reps/backend';
import { slotRevision, type FoodEntry, type MealSlot } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { Button } from '../../../ui-kit/index.ts';
import { commandMessage, entryName, type FoodContext } from './shared.ts';
import './food.css';

export interface MealMovePanelProps extends FoodContext {
  entry: FoodEntry;
  slots: ReadonlyArray<MealSlot>;
  /** `moved` is false when nothing was written (the same meal, or cancelled). */
  onClose(moved: boolean): void;
  /** The entry changed elsewhere: the day reads again. */
  onStale(): void;
}

export function MealMovePanel(props: MealMovePanelProps): ReactElement {
  const { data, accountId, online, entry, slots, onClose, onStale } = props;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The row's menu button opened the panel: it gets focus back when the panel closes.
    const opener = box.current?.closest('li')?.querySelector<HTMLElement>('[aria-haspopup="menu"]');
    box.current?.querySelector('button')?.focus();
    return () => {
      if (document.activeElement === document.body) opener?.focus();
    };
  }, []);

  const move = async (mealSlotId: Uuid | null): Promise<void> => {
    if (inFlight.current) return;
    setError(null);
    if (mealSlotId === (entry.mealSlotId ?? null)) return onClose(false);
    if (!online) return setError(t('error.offlineWrite'));
    inFlight.current = true;
    setBusy(true);
    const revise = { entryId: entry.id, baseRevision: entry.revision, input: slotRevision(entry, mealSlotId) };
    const done = await runWithPending(
      pendingKey(accountId, 'food_revise_entry', entry.id, 'slot'),
      revise,
      (operationId) => data.reviseFoodEntry(revise, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (done.ok) return onClose(true);
    if (done.error.kind === 'stale_revision') {
      onStale();
      return setError(tSlot('food.meals.slotStale'));
    }
    setError(t(commandMessage(done.error)));
  };

  return (
    <div ref={box} role="group" aria-label={tSlot('food.entry.slot.moveName', { name: entryName(entry) })}>
      <div className="food__row">
        {[...slots, null].map((slot) => (
          <Button key={slot?.id ?? 'none'} variant="secondary" busy={busy} onPress={() => void move(slot?.id ?? null)}>
            {slot?.label ?? tSlot('food.meals.slotNone')}
          </Button>
        ))}
        <Button variant="secondary" onPress={() => onClose(false)}>
          {t('action.cancel')}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="field__error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
