// Nutrient and water targets (F-095; contracts.md §2.4 C-FO-29..C-FO-31; ADR-026, D-484). Absolute units only (g, mg,
// ml), an optional weekday, owner-only. No percent and no reference value are coded.
import type { Decimal } from '../../../shared/decimal.ts';
import { parseDecimalRo } from '../../../shared/decimal.ts';
import type { CommonCommandError, Invalid } from '../../../shared/errors.ts';
import type { AccountId, Uuid } from '../../../shared/ids.ts';
import { err, ok, type Result } from '../../../shared/result.ts';
import { parseCivilDate, type CivilDate } from '../../../shared/time.ts';
import { compareDecimals } from './energy.ts';
import { NUTRIENT_KEYS, NUTRIENT_UNIT, type NutrientKey } from './nutrients.ts';

export type TargetNutrient = NutrientKey | 'water';
export type TargetUnit = 'g' | 'mg' | 'ml';
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const TARGET_NUTRIENTS: ReadonlyArray<TargetNutrient> = [...NUTRIENT_KEYS, 'water'];

/** The unit of a target follows its nutrient: water in ml, cholesterol and sodium in mg, the others in g. */
export const targetUnit = (nutrient: TargetNutrient): TargetUnit =>
  nutrient === 'water' ? 'ml' : NUTRIENT_UNIT[nutrient];

export type NutrientTarget = {
  id: Uuid;
  clientId: AccountId;
  nutrient: TargetNutrient;
  amount: Decimal;
  unit: TargetUnit;
  weekday: Weekday | null;
  effectiveFrom: CivilDate;
  revision: number;
};
export type TargetInput = {
  nutrient: TargetNutrient;
  amount: Decimal;
  unit: TargetUnit;
  weekday?: Weekday;
  effectiveFrom: CivilDate;
};
export type TargetField = 'nutrient' | 'amount' | 'unit' | 'weekday' | 'effectiveFrom';
export type TargetError = Invalid<TargetField> | CommonCommandError;

/** The target form as typed; an empty weekday means every day. */
export type TargetDraft = { nutrient: TargetNutrient | null; amount: string; weekday: string; effectiveFrom: string };

export function validateTargetInput(draft: TargetDraft): Result<TargetInput, Invalid<TargetField>[]> {
  const problems: Invalid<TargetField>[] = [];
  if (draft.nutrient === null) problems.push({ kind: 'invalid', field: 'nutrient', code: 'required' });
  const amount = parseDecimalRo(draft.amount);
  if (!amount.ok || compareDecimals(amount.value, '0' as Decimal) <= 0)
    problems.push({ kind: 'invalid', field: 'amount', code: 'required_positive' });
  const weekday = draft.weekday === '' ? null : Number(draft.weekday);
  if (weekday !== null && !(Number.isInteger(weekday) && weekday >= 1 && weekday <= 7))
    problems.push({ kind: 'invalid', field: 'weekday', code: 'range' });
  const from = parseCivilDate(draft.effectiveFrom);
  if (!from.ok) problems.push({ kind: 'invalid', field: 'effectiveFrom', code: 'required' });
  if (problems.length > 0 || draft.nutrient === null || !amount.ok || !from.ok) return err(problems);
  return ok({
    nutrient: draft.nutrient,
    amount: amount.value,
    unit: targetUnit(draft.nutrient),
    ...(weekday === null ? {} : { weekday: weekday as Weekday }),
    effectiveFrom: from.value,
  });
}

/** Monday = 1 … Sunday = 7 of a calendar date. */
export function weekdayOf(date: CivilDate): Weekday {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return (day === 0 ? 7 : day) as Weekday;
}

/** C-FO-31: a target of the date's weekday wins over an every-day target; then the latest start not after the date. */
export function resolveTarget(input: {
  targets: ReadonlyArray<NutrientTarget>;
  nutrient: TargetNutrient;
  date: CivilDate;
}): NutrientTarget | null {
  const weekday = weekdayOf(input.date);
  const eligible = input.targets.filter(
    (target) =>
      target.nutrient === input.nutrient &&
      target.effectiveFrom <= input.date &&
      (target.weekday === null || target.weekday === weekday),
  );
  eligible.sort(
    (a, b) => Number(b.weekday !== null) - Number(a.weekday !== null) || b.effectiveFrom.localeCompare(a.effectiveFrom),
  );
  return eligible[0] ?? null;
}
