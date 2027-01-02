// Per-meal targets section of SCR-056 (Task 210, F-106 Meal-level calorie and macro targets): each of the owner's meals
// with today's total against its target, and the form that sets a meal's target from a date. The person's own amounts
// only: nothing is suggested, split or prefilled. One save per intent (ADR-010); the figures change only after the save is
// confirmed (F-004). Offline the section adds no alert of its own; it keeps what it loaded, or shows nothing.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tSlot } from '@reps/i18n/w4food';
import { tMealTargets } from '@reps/i18n/w6food';
import { pendingKey, runWithPending } from '@reps/backend';
import {
  readOrSeedMealSlots,
  resolveMealTarget,
  validateGoalInput,
  validateMealTargetInput,
  type FoodEntry,
  type FoodMealSlots,
  type FoodMealTargets,
  type MealSlot,
  type MealTarget,
  type MealTargetDraft,
} from '@reps/domain-food';
import {
  Button,
  ChoiceGroup,
  NumberField,
  readFailureText,
  TextField,
  useDiscardGuard,
  useFocusRefusal,
  ReadError,
} from '../../../ui-kit/index.ts';
import { mealTargetText } from '@reps/app-core/meal-targets';
import { baseCommandMessage, decimalText, type FoodContext } from './shared.ts';
import './food.css';

export interface MealTargetsSectionProps extends FoodContext {
  mealTargets: FoodMealTargets;
  mealSlots: FoodMealSlots;
}

type FormField = 'mealSlotId' | 'energy' | 'proteinG' | 'fatG' | 'carbohydrateG' | 'effectiveFrom';

type Loaded = { slots: MealSlot[]; targets: MealTarget[]; entries: FoodEntry[] };

const macrosText = (target: MealTarget): string => {
  const macros = [
    target.proteinG && tMealTargets('food.mealTargets.protein', { amount: decimalText(target.proteinG) }),
    target.carbohydrateG && tMealTargets('food.mealTargets.carbs', { amount: decimalText(target.carbohydrateG) }),
    target.fatG && tMealTargets('food.mealTargets.fat', { amount: decimalText(target.fatG) }),
  ]
    .filter(Boolean)
    .join(' · ');
  return macros ? tMealTargets('food.mealTargets.macros', { macros }) : '';
};

export function MealTargetsSection(props: MealTargetsSectionProps): ReactElement | null {
  const { data, mealTargets, mealSlots, accountId, today, online } = props;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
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
  const [errors, setErrors] = useState<Partial<Record<FormField, string>>>({});
  const [formBox, refused] = useFocusRefusal<HTMLFormElement>();
  const errorOf = (field: FormField): { error?: string } => {
    const error = errors[field];
    return error ? { error } : {};
  };
  // The typed amounts; the chosen meal and date stay after a save.
  const discard = useDiscardGuard(
    [draft.energy, draft.proteinG, draft.fatG, draft.carbohydrateG].some((v) => v !== ''),
  );

  useEffect(() => {
    let live = true;
    const read = async (): Promise<void> => {
      const [slots, targets, day] = await Promise.all([
        readOrSeedMealSlots(mealSlots, accountId),
        mealTargets.getMealTargets({ accountId }),
        data.getFoodDay({ date: today, accountId }),
      ]);
      if (!live) return;
      if (!slots.ok) return setFailed(slots.error);
      if (!targets.ok) return setFailed(targets.error);
      if (!day.ok) return setFailed(day.error);
      setFailed(null);
      setLoaded({ slots: slots.value, targets: targets.value, entries: day.value.entries });
    };
    void read();
    return () => {
      live = false;
    };
  }, [data, mealTargets, mealSlots, accountId, today, attempt, online]);

  const update = (next: Partial<MealTargetDraft>) => {
    setSaved(false);
    setMessage(null);
    setErrors({});
    setDraft((d) => ({ ...d, ...next }));
  };

  const submit = async () => {
    if (inFlight.current) return; // a double tap never sends a second command
    if (saved) return; // already saved and nothing edited since: the emptied form is not "invalid"
    setSaved(false);
    if (!online) return setMessage(t('error.offlineWrite'));
    const checked = validateMealTargetInput(draft);
    if (!checked.ok) {
      const found: Partial<Record<FormField, string>> = {};
      if (draft.mealSlotId === null) found.mealSlotId = t('food.choiceNeeded');
      const amounts = validateGoalInput({ ...draft, unit: 'kcal' });
      for (const { field } of amounts.ok ? [] : amounts.error) {
        if (field === 'energy') found.energy = t('food.targets.invalid');
        if (field === 'proteinG' || field === 'fatG' || field === 'carbohydrateG')
          found[field] = t('food.nutrient.invalid');
        if (field === 'effectiveFrom') found.effectiveFrom = t('food.dateNeeded');
      }
      setErrors(found);
      setMessage(null);
      return refused();
    }
    const input = checked.value;
    inFlight.current = true;
    setBusy(true);
    const done = await runWithPending(
      pendingKey(accountId, 'food_set_meal_target', input.mealSlotId, input.effectiveFrom, input.energyKcal),
      input,
      (operationId) => mealTargets.setMealTarget(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      const error = done.error;
      const base = baseCommandMessage(error);
      if (base) return setMessage(t(base));
      if (error.kind !== 'invalid') return setMessage(t('error.generic'));
      if (!('field' in error) || error.field !== 'mealSlotId')
        return setMessage(tMealTargets('food.mealTargets.invalid'));
      // The chosen meal is gone: read the meals again and ask for another.
      setDraft((d) => ({ ...d, mealSlotId: null }));
      setAttempt((n) => n + 1);
      setErrors({ mealSlotId: tSlot('food.meals.slotUnknown') });
      return refused();
    }
    setDraft((d) => ({ ...d, energy: '', proteinG: '', fatG: '', carbohydrateG: '' }));
    setSaved(true);
    setAttempt((n) => n + 1);
  };

  const offline = !online || failed?.kind === 'offline';
  const readError =
    failed && !offline ? <ReadError text={readFailureText(failed)} onRetry={() => setAttempt((n) => n + 1)} /> : null;
  if (!loaded && !readError) return null;
  return (
    <section className="food__section food__section--meal-targets" aria-labelledby="food-meal-targets-title">
      <h2 id="food-meal-targets-title" className="food__section-title">
        {tMealTargets('food.mealTargets.title')}
      </h2>
      {readError}
      {loaded ? (
        <>
          <ul className="food__list">
            {loaded.slots.map((slot) => {
              const target = resolveMealTarget({ targets: loaded.targets, mealSlotId: slot.id, date: today });
              const macros = target ? macrosText(target) : '';
              return (
                <li key={slot.id} className="food__entry">
                  <span className="food__entry-text">
                    {mealTargetText({ targets: loaded.targets, slot, date: today, entries: loaded.entries })}
                    {macros ? ` · ${macros}` : ''}
                  </span>
                </li>
              );
            })}
          </ul>
          <details className="food__disclosure">
            <summary>{tMealTargets('food.mealTargets.open')}</summary>
            <form
              ref={formBox}
              className="food"
              aria-labelledby="food-meal-targets-title"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <fieldset disabled={busy} style={{ display: 'contents' }}>
                <ChoiceGroup
                  legend={tSlot('food.meals.slot')}
                  value={draft.mealSlotId}
                  options={loaded.slots.map((slot) => ({ value: slot.id, label: slot.label }))}
                  onChange={(mealSlotId) => update({ mealSlotId })}
                  {...errorOf('mealSlotId')}
                />
                <NumberField
                  id="meal-target-energy"
                  label={tMealTargets('food.mealTargets.energy')}
                  value={draft.energy}
                  onChange={(energy) => update({ energy })}
                  {...errorOf('energy')}
                />
                <NumberField
                  id="meal-target-protein"
                  label={t('food.goals.protein')}
                  value={draft.proteinG}
                  onChange={(proteinG) => update({ proteinG })}
                  {...errorOf('proteinG')}
                />
                <NumberField
                  id="meal-target-carbs"
                  label={t('food.goals.carbs')}
                  value={draft.carbohydrateG}
                  onChange={(carbohydrateG) => update({ carbohydrateG })}
                  {...errorOf('carbohydrateG')}
                />
                <NumberField
                  id="meal-target-fat"
                  label={t('food.goals.fat')}
                  value={draft.fatG}
                  onChange={(fatG) => update({ fatG })}
                  {...errorOf('fatG')}
                />
                <TextField
                  label={t('food.goals.from')}
                  type="date"
                  value={draft.effectiveFrom}
                  onChange={(effectiveFrom) => update({ effectiveFrom })}
                  {...errorOf('effectiveFrom')}
                />
              </fieldset>
              {message ? (
                <p role="alert" className="field__error">
                  {message}
                </p>
              ) : null}
              {/* Stays mounted so the message is announced. */}
              <p role="status">{saved ? tMealTargets('food.mealTargets.saved') : ''}</p>
              <Button variant="secondary" type="submit" busy={busy}>
                {tMealTargets('food.mealTargets.save')}
              </Button>
            </form>
          </details>
          {discard}
        </>
      ) : null}
    </section>
  );
}
