// Meal names on the native day view (Task 231, F-124; web: food/ui/MealSlotsSection.tsx): the owner's slot labels and the
// form that renames them. It adds, removes and reassigns nothing. The whole set is saved once, with the ids and at the
// revision read when the form opened, so a later re-read never lets Save overwrite another device's newer rename.
import { RetryBlock } from '../RetryBlock.tsx';
import { t } from '@reps/i18n';
import { tMeals, type W1FoodKey } from '@reps/i18n/w1food';
import { foodMealSlots, readOrSeedMealSlots, type MealSlot } from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import { AppText, Button, StatusBanner, TextField } from '@reps/ui-native';
import { useEffect, useRef, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { readFailureText } from '../read-failure.ts';
import { commandMessage } from './shared.ts';

type Draft = { ids: MealSlot['id'][]; labels: string[]; baseRevision: number };

const draftOf = (slots: ReadonlyArray<MealSlot>): Draft => ({
  ids: slots.map((slot) => slot.id),
  labels: slots.map((slot) => slot.label),
  baseRevision: slots[0]?.revision ?? 0,
});

export function MealSlotsSection(props: {
  accountId: AccountId;
  online: boolean;
  /** A change makes the slots read again. */
  reloadKey: number;
  onSlots: (slots: ReadonlyArray<MealSlot>) => void;
}) {
  const { accountId, online, reloadKey, onSlots } = props;
  const [slots, setSlots] = useState<MealSlot[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [failed, setFailed] = useState<{ kind: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [refusedField, setRefusedField] = useState<{ index: number; text: string } | null>(null);
  const [message, setMessage] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    let live = true;
    void readOrSeedMealSlots(foodMealSlots, accountId).then((found) => {
      if (!live) return;
      setFailed(found.ok ? null : found.error);
      if (!found.ok) return;
      setSlots(found.value);
      onSlots(found.value);
    });
    return () => {
      live = false;
    };
  }, [accountId, reloadKey, attempt, onSlots]);

  // Offline the day view already says what it can show; nothing is added here.
  const readError =
    failed && failed.kind !== 'offline' ? (
      <RetryBlock
        text={failed.kind === 'consent_required' ? t('consent.required') : readFailureText(failed)}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    ) : null;
  if (!slots) return readError;
  const show = (next: MealSlot[]) => {
    setSlots(next);
    onSlots(next);
  };
  const fail = (key: W1FoodKey) => setMessage({ tone: 'error', text: tMeals(key) });

  const save = async (): Promise<void> => {
    if (!draft || inFlight.current) return;
    setMessage(null);
    setRefusedField(null);
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    inFlight.current = true;
    setSaving(true);
    const input = {
      slots: draft.ids.map((id, i) => ({ id, label: draft.labels[i] ?? '' })),
      baseRevision: draft.baseRevision,
    };
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_meal_slots', accountId, 'rename'),
      input,
      (operationId) => foodMealSlots.saveMealSlots(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setSaving(false);
    if (done.ok) {
      show(done.value.slots);
      setDraft(null);
      return setMessage({ tone: 'info', text: tMeals('food.meals.renameSaved') });
    }
    const error = done.error;
    if (error.kind === 'invalid' && 'index' in error && error.index !== undefined) {
      const key = error.code === 'too_long' ? 'food.meals.renameTooLong' : 'food.meals.renameRequired';
      setRefusedField({ index: error.index, text: tMeals(key) });
      return fail(key);
    }
    if (error.kind === 'stale_revision') {
      show(error.current);
      setDraft(draftOf(error.current));
      return fail('food.meals.renameStale');
    }
    setMessage({ tone: 'error', text: t(commandMessage(error)) });
  };

  return (
    <>
      <AppText accessibilityRole="header">{tMeals('food.meals.renameHeading')}</AppText>
      <AppText>{slots.map((slot) => slot.label).join(' · ')}</AppText>
      {draft ? (
        <>
          {draft.ids.map((id, i) => (
            <TextField
              key={id}
              label={tMeals('food.meals.renameField', { n: String(i + 1) })}
              value={draft.labels[i] ?? ''}
              onChangeText={(value) =>
                setDraft({ ...draft, labels: draft.labels.map((old, j) => (j === i ? value : old)) })
              }
              {...(refusedField?.index === i ? { errorText: refusedField.text } : {})}
            />
          ))}
          <Button
            variant="secondary"
            label={tMeals('food.meals.renameSave')}
            disabled={saving}
            onPress={() => void save()}
          />
          <Button variant="secondary" label={t('action.cancel')} disabled={saving} onPress={() => setDraft(null)} />
        </>
      ) : (
        <Button
          variant="secondary"
          label={tMeals('food.meals.rename')}
          onPress={() => {
            setMessage(null);
            setDraft(draftOf(slots));
          }}
        />
      )}
      {readError}
      {message ? <StatusBanner tone={message.tone} message={message.text} /> : null}
    </>
  );
}
