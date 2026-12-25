// Routine meal suggestions (Task 196, PT-257; PF-114 routine meals suggested on the due day; contracts.md C-FO-36,
// C-FO-37, C-FO-45). Which routine items are due on a civil date, and the status of each. A date is a calendar day with no
// zone (ADR-013, D-307): the weekday comes from the civil date itself (ISO, Monday 1 to Sunday 7), so a change of device
// zone never moves a suggestion to another day. A suggestion is a status, never an entry: nothing here carries energy or
// reaches a day total, which read entries only (AC 3; the tables are `food_routine_items` and `food_suggestion_states`,
// Task 195). A skip is its own status, distinct from no response (which has no row). Out: no screen, no notification.
// `validateRoutineItem` checks the editor's raw values for both apps.
// Pure: imports only the kernel and this model (EN-4).
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { weekdayOf, type Weekday } from './targets.ts';
import type { Basis, EnergyUnit, PreparationState } from './types.ts';
import { readDecimal } from './validate.ts';

/** A routine item: the template of a meal and the weekdays it is due on (ISO 1 = Monday .. 7 = Sunday). */
export type RoutineItem = {
  id: Uuid;
  foodName: string | null;
  labelEnergyValue: Decimal;
  energyUnit: EnergyUnit;
  basis: Basis;
  preparationState: PreparationState;
  portionQuantity: Decimal;
  weekdays: Weekday[];
  active: boolean;
  /** The row's revision, read for the editor's replace (Task 197, C-FO-52); absent on a hand-made item. */
  revision?: number;
};

/** The owner's answer for one item on one date; no row means no response. */
export type SuggestionState = {
  itemId: Uuid;
  date: CivilDate;
  state: 'confirmed' | 'skipped';
  entryId: Uuid | null;
};

/** `due`: offered and not answered; `confirmed` and `skipped`: answered for the date. */
export type SuggestionStatus = 'due' | 'confirmed' | 'skipped';
export type Suggestion = { item: RoutineItem; date: CivilDate; status: SuggestionStatus };

/** Whether the item is due on the civil date: active and the date's weekday is in its set. */
export function isDueOn(item: RoutineItem, date: CivilDate): boolean {
  return item.active && item.weekdays.includes(weekdayOf(date));
}

/** The items due on the date with their status, in the order given; an answer for another date is ignored. */
export function suggestionsFor(
  items: readonly RoutineItem[],
  states: readonly SuggestionState[],
  date: CivilDate,
): Suggestion[] {
  const answers = new Map<Uuid, SuggestionState['state']>();
  for (const state of states) if (state.date === date) answers.set(state.itemId, state.state);
  return items
    .filter((item) => isDueOn(item, date))
    .map((item) => ({ item, date, status: answers.get(item.id) ?? 'due' }));
}

/** What the day offers now: a skipped or confirmed item is not offered again that day (AC 2). */
export function offeredSuggestions(suggestions: readonly Suggestion[]): Suggestion[] {
  return suggestions.filter((suggestion) => suggestion.status === 'due');
}

/** The editor's raw values: numbers as typed, choices null until chosen (D-301). */
export type RoutineItemDraft = {
  energy: string;
  unit: EnergyUnit | null;
  basis: Basis | null;
  portion: string;
  days: ReadonlySet<Weekday>;
};

/** Each refused field with the message key id of its problem. */
export type RoutineItemProblems = {
  energy?: 'form.number' | 'form.notNegative';
  unit?: 'food.form.unitRequired';
  basis?: 'food.form.basisRequired';
  portion?: 'food.form.portionPositive';
  days?: 'food.routine.needDay';
};

export type RoutineItemValues = {
  labelEnergyValue: Decimal;
  energyUnit: EnergyUnit;
  basis: Basis;
  portionQuantity: Decimal;
  weekdays: Weekday[];
};

/** Every failing rule, or the values to save: energy not negative (BR-001), portion above zero, at least one weekday. */
export function validateRoutineItem(draft: RoutineItemDraft): Result<RoutineItemValues, RoutineItemProblems> {
  const problems: RoutineItemProblems = {};
  const energy = readDecimal(draft.energy);
  const portion = readDecimal(draft.portion);
  if (energy === null) problems.energy = 'form.number';
  else if (Number(energy) < 0) problems.energy = 'form.notNegative';
  if (draft.unit === null) problems.unit = 'food.form.unitRequired';
  if (draft.basis === null) problems.basis = 'food.form.basisRequired';
  if (portion === null || Number(portion) <= 0) problems.portion = 'food.form.portionPositive';
  if (draft.days.size === 0) problems.days = 'food.routine.needDay';
  if (Object.keys(problems).length > 0 || energy === null || portion === null || !draft.unit || !draft.basis)
    return err(problems);
  return ok({
    labelEnergyValue: energy,
    energyUnit: draft.unit,
    basis: draft.basis,
    portionQuantity: portion,
    weekdays: [...draft.days].sort(),
  });
}
