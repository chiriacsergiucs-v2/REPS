// Per-meal targets on the native goals screen and food day (Task 210, F-106 Meal-level calorie and macro targets; web:
// food/ui/MealTargetsSection.tsx and MealTargetLines.tsx): each meal with its kcal total against its target on a date
// (BR-010, nothing converted, D-302) and, on the goals screen, the form that sets a target from a date. One save per
// intent (ADR-010). Offline the sections add no alert of their own; they keep what they loaded, or show nothing.
import { t } from '@reps/i18n';
import { tSlot } from '@reps/i18n/w4food';
import { tMealTargets } from '@reps/i18n/w6food';
import {
  foodData,
  foodMealSlots,
  foodMealTargets,
  formatAmount,
  formatEnergy,
  mealTargetProgress,
  readOrSeedMealSlots,
  resolveMealTarget,
  validateMealTargetInput,
  type FoodEntry,
  type MealSlot,
  type MealTarget,
  type MealTargetDraft,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText, Button, ChoiceGroup, StatusBanner, TextField, useTheme } from '@reps/ui-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { DateField } from '../DateField.tsx';
import { useJournalContext } from '../journal-context.ts';
import { readFailureText } from '../read-failure.ts';
import { useRefocus } from '../use-refocus.ts';
import { commandMessage } from './shared.ts';

/** The slot's line on a date: the total against the target, the target alone without a kcal entry, else no target. */
function mealTargetText(
  targets: ReadonlyArray<MealTarget>,
  slot: MealSlot,
  date: CivilDate,
  entries: ReadonlyArray<FoodEntry>,
): string {
  const target = resolveMealTarget({ targets, mealSlotId: slot.id, date });
  if (!target) return tMealTargets('food.mealTargets.none', { meal: slot.label });
  const progress = mealTargetProgress({ targets, mealSlotId: slot.id, date, entries });
  const values = { meal: slot.label, target: formatEnergy(target.energyKcal) };
  const total = progress?.total ?? null;
  const line =
    total === null
      ? tMealTargets('food.mealTargets.target', values)
      : tMealTargets('food.mealTargets.progress', { ...values, logged: formatEnergy(total) });
  return progress?.hasKj ? `${line} · ${tMealTargets('food.mealTargets.kj')}` : line;
}

const macrosText = (target: MealTarget): string => {
  const macros = [
    target.proteinG && tMealTargets('food.mealTargets.protein', { amount: formatAmount(target.proteinG) }),
    target.carbohydrateG && tMealTargets('food.mealTargets.carbs', { amount: formatAmount(target.carbohydrateG) }),
    target.fatG && tMealTargets('food.mealTargets.fat', { amount: formatAmount(target.fatG) }),
  ]
    .filter(Boolean)
    .join(' · ');
  return macros ? tMealTargets('food.mealTargets.macros', { macros }) : '';
};

function ReadFailure({ error, onRetry }: { error: { readonly kind: string }; onRetry: () => void }) {
  return (
    <>
      <StatusBanner
        tone="error"
        message={error.kind === 'consent_required' ? t('consent.required') : readFailureText(error)}
      />
      <Button variant="secondary" label={t('action.retry')} onPress={onRetry} />
    </>
  );
}

/** The food day's lines: only a meal with a target on the date has one. */
export function MealTargetLines(props: {
  accountId: AccountId;
  date: CivilDate;
  slots: ReadonlyArray<MealSlot>;
  entries: ReadonlyArray<FoodEntry>;
  reloadKey: number;
}) {
  const { accountId, date, slots, entries, reloadKey } = props;
  const { online } = useJournalContext();
  const [stored, setStored] = useState<{ accountId: AccountId; targets: MealTarget[] } | null>(null);
  const [failed, setFailed] = useState<{ kind: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void foodMealTargets.getMealTargets({ accountId }).then((found) => {
      if (!live) return;
      setFailed(found.ok ? null : found.error);
      if (found.ok) setStored({ accountId, targets: found.value });
    });
    return () => {
      live = false;
    };
  }, [accountId, reloadKey, attempt, online]);

  if (failed && online && failed.kind !== 'offline') {
    return <ReadFailure error={failed} onRetry={() => setAttempt((n) => n + 1)} />;
  }
  const targets = stored?.accountId === accountId ? stored.targets : [];
  return (
    <>
      {slots
        .filter((slot) => resolveMealTarget({ targets, mealSlotId: slot.id, date }))
        .map((slot) => (
          <AppText key={slot.id}>{mealTargetText(targets, slot, date, entries)}</AppText>
        ))}
    </>
  );
}

type Loaded = { accountId: AccountId; slots: MealSlot[]; targets: MealTarget[]; entries: FoodEntry[] };

/** The goals screen's section: today's meals against their targets, and the form that sets one. */
export function MealTargetsSection({ accountId }: { accountId: AccountId }) {
  const theme = useTheme();
  const { today, online } = useJournalContext();
  const [stored, setStored] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState<{ kind: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState<MealTargetDraft>({
    mealSlotId: null,
    energy: '',
    proteinG: '',
    fatG: '',
    carbohydrateG: '',
    effectiveFrom: today,
  });
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  useRefocus(() => setAttempt((n) => n + 1));

  useEffect(() => {
    let live = true;
    const read = async (): Promise<void> => {
      const [slots, targets, day] = await Promise.all([
        readOrSeedMealSlots(foodMealSlots, accountId),
        foodMealTargets.getMealTargets({ accountId }),
        foodData.getFoodDay({ date: today, accountId }),
      ]);
      if (!live) return;
      if (!slots.ok) return setFailed(slots.error);
      if (!targets.ok) return setFailed(targets.error);
      if (!day.ok) return setFailed(day.error);
      setFailed(null);
      setStored({ accountId, slots: slots.value, targets: targets.value, entries: day.value.entries });
    };
    void read();
    return () => {
      live = false;
    };
  }, [accountId, today, attempt, online]);

  const update = (next: Partial<MealTargetDraft>) => {
    setSaved(false);
    setMessage(null);
    setDraft((d) => ({ ...d, ...next }));
  };

  const submit = async () => {
    if (inFlight.current) return; // a double tap never sends a second command
    setSaved(false);
    if (!online) return setMessage(t('error.offlineWrite'));
    const checked = validateMealTargetInput(draft);
    if (!checked.ok) return setMessage(tMealTargets('food.mealTargets.invalid'));
    const input = checked.value;
    inFlight.current = true;
    setBusy(true);
    const done = await runWithPending(
      pendingKey(accountId, 'food_set_meal_target', input.mealSlotId, input.effectiveFrom, input.energyKcal),
      input,
      (operationId) => foodMealTargets.setMealTarget(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      const error = done.error;
      if (error.kind !== 'invalid') return setMessage(t(commandMessage(error)));
      if (!('field' in error) || error.field !== 'mealSlotId')
        return setMessage(tMealTargets('food.mealTargets.invalid'));
      // The chosen meal is gone: read the meals again and ask for another.
      setDraft((d) => ({ ...d, mealSlotId: null }));
      setAttempt((a) => a + 1);
      return setMessage(tSlot('food.meals.slotUnknown'));
    }
    setDraft((d) => ({ ...d, energy: '', proteinG: '', fatG: '', carbohydrateG: '' }));
    setSaved(true);
    setAttempt((n) => n + 1);
  };

  const loaded = stored?.accountId === accountId ? stored : null;
  const readError =
    failed && online && failed.kind !== 'offline' ? (
      <ReadFailure error={failed} onRetry={() => setAttempt((n) => n + 1)} />
    ) : null;
  if (!loaded) return readError;
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityRole="header" color="muted">
        {tMealTargets('food.mealTargets.title')}
      </AppText>
      {readError}
      {loaded.slots.map((slot) => {
        const target = resolveMealTarget({ targets: loaded.targets, mealSlotId: slot.id, date: today });
        const macros = target ? macrosText(target) : '';
        return (
          <AppText key={slot.id}>
            {[mealTargetText(loaded.targets, slot, today, loaded.entries), macros].filter(Boolean).join(' · ')}
          </AppText>
        );
      })}
      <ChoiceGroup
        legend={tSlot('food.meals.slot')}
        value={draft.mealSlotId}
        disabled={busy}
        options={loaded.slots.map((slot) => ({ value: slot.id, label: slot.label }))}
        onChange={(mealSlotId) => update({ mealSlotId })}
      />
      <TextField
        label={tMealTargets('food.mealTargets.energy')}
        value={draft.energy}
        keyboardType="decimal-pad"
        editable={!busy}
        onChangeText={(energy) => update({ energy })}
      />
      <TextField
        label={t('food.goals.protein')}
        value={draft.proteinG}
        keyboardType="decimal-pad"
        editable={!busy}
        onChangeText={(proteinG) => update({ proteinG })}
      />
      <TextField
        label={t('food.goals.carbs')}
        value={draft.carbohydrateG}
        keyboardType="decimal-pad"
        editable={!busy}
        onChangeText={(carbohydrateG) => update({ carbohydrateG })}
      />
      <TextField
        label={t('food.goals.fat')}
        value={draft.fatG}
        keyboardType="decimal-pad"
        editable={!busy}
        onChangeText={(fatG) => update({ fatG })}
      />
      <DateField
        label={t('food.goals.from')}
        initial={today}
        disabled={busy}
        value={draft.effectiveFrom}
        onChange={(effectiveFrom) => update({ effectiveFrom })}
      />
      {message ? <StatusBanner tone="error" message={message} /> : null}
      {saved ? <StatusBanner message={tMealTargets('food.mealTargets.saved')} /> : null}
      <Button
        label={busy ? t('state.saving') : tMealTargets('food.mealTargets.save')}
        disabled={busy}
        onPress={() => void submit()}
      />
    </View>
  );
}
