// Moving one entry of the native day list to another meal (Task 204; web: food/ui/MealMovePanel.tsx): one revision with
// the stored inputs unchanged, one operation id until a definitive answer; the same meal writes nothing.
import { t } from '@reps/i18n';
import { tSlot } from '@reps/i18n/w4food';
import { foodData, slotRevision, type FoodEntry, type MealSlot } from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { AppText, Button, StatusBanner, useAnnounce } from '@reps/ui-native';
import { useRef, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { commandMessage, entryName } from './shared.ts';

export function MealMovePanel(props: {
  accountId: AccountId;
  online: boolean;
  entry: FoodEntry;
  slots: ReadonlyArray<MealSlot>;
  onClose: (moved: boolean) => void;
  onStale: () => void;
}) {
  const { accountId, online, entry, slots, onClose, onStale } = props;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  // The panel opens under its row.
  const heading = tSlot('food.entry.slot.moveName', { name: entryName(entry) });
  useAnnounce(heading, { everywhere: true });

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
      (operationId) => foodData.reviseFoodEntry(revise, { operationId, accountId }),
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
    <>
      <AppText accessibilityRole="header">{heading}</AppText>
      {[...slots, null].map((slot) => (
        <Button
          key={slot?.id ?? 'none'}
          variant="secondary"
          label={slot?.label ?? tSlot('food.meals.slotNone')}
          selected={(slot?.id ?? null) === (entry.mealSlotId ?? null)}
          disabled={busy}
          onPress={() => void move(slot?.id ?? null)}
        />
      ))}
      <Button variant="secondary" label={t('action.cancel')} disabled={busy} onPress={() => onClose(false)} />
      {error ? <StatusBanner tone="error" message={error} /> : null}
    </>
  );
}
