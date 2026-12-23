// The meals of one date against their targets on the food day (Task 210, F-106 Meal-level calorie and macro targets):
// only a meal with a target on that date has a line; the total is the kcal of its entries (BR-010), nothing is converted
// (D-302). Passed to the day view as a slot when F-106 is enabled.
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tMealTargets } from '@reps/i18n/w6food';
import {
  formatEnergy,
  mealTargetProgress,
  resolveMealTarget,
  type FoodEntry,
  type FoodMealTargets,
  type MealSlot,
  type MealTarget,
} from '@reps/domain-food';
import type { CivilDate } from '@reps/shared/time';
import { Button, readFailureText } from '../../../ui-kit/index.ts';
import { baseCommandMessage, type FoodContext } from './shared.ts';
import './food.css';

/** The slot's line on a date: the total against the target, the target alone without a kcal entry, else no target. */
export function mealTargetText(input: {
  targets: ReadonlyArray<MealTarget>;
  slot: MealSlot;
  date: CivilDate;
  entries: ReadonlyArray<FoodEntry>;
}): string {
  const { targets, slot, date, entries } = input;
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

export interface MealTargetLinesProps extends FoodContext {
  mealTargets: FoodMealTargets;
  date: CivilDate;
  slots: ReadonlyArray<MealSlot>;
  entries: ReadonlyArray<FoodEntry>;
  reloadKey: number;
}

export function MealTargetLines(props: MealTargetLinesProps): ReactElement | null {
  const { mealTargets, accountId, date, slots, entries, reloadKey, online } = props;
  const [targets, setTargets] = useState<MealTarget[] | null>(null);
  const [failed, setFailed] = useState<{ kind: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void mealTargets.getMealTargets({ accountId }).then((found) => {
      if (!live) return;
      setFailed(found.ok ? null : found.error);
      if (found.ok) setTargets(found.value);
    });
    return () => {
      live = false;
    };
  }, [mealTargets, accountId, reloadKey, attempt, online]);

  // Offline the day view already says what it can show; nothing is added here.
  if (failed && online && failed.kind !== 'offline') {
    const base = baseCommandMessage(failed);
    return (
      <div>
        <p role="alert">{base ? t(base) : readFailureText(failed)}</p>
        <Button variant="secondary" onPress={() => setAttempt((n) => n + 1)}>
          {t('action.retry')}
        </Button>
      </div>
    );
  }
  if (!targets) return null;
  const shown = slots.filter((slot) => resolveMealTarget({ targets, mealSlotId: slot.id, date }));
  if (shown.length === 0) return null;
  return (
    <ul className="food__list" aria-label={tMealTargets('food.mealTargets.title')}>
      {shown.map((slot) => (
        <li key={slot.id} className="food__entry">
          <span className="food__entry-text">{mealTargetText({ targets, slot, date, entries })}</span>
        </li>
      ))}
    </ul>
  );
}
