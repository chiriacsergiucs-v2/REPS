// Personal goals (F-093; contracts.md §2.4 C-FO-22..C-FO-27; ADR-026, D-482, D-485). A goal is an amount the person (or
// a trainer with a nutrition grant) set; no value is computed from body data and no reference value is coded. A day in
// the other energy unit shows no progress: nothing is converted (D-302).
import type { Decimal } from '../../../shared/decimal.ts';
import { parseDecimalRo } from '../../../shared/decimal.ts';
import type { CommonCommandError, Denied, Invalid } from '../../../shared/errors.ts';
import type { AccountId, Uuid } from '../../../shared/ids.ts';
import { err, ok, type Result } from '../../../shared/result.ts';
import { parseCivilDate, type CivilDate } from '../../../shared/time.ts';
import { compareDecimals } from './energy.ts';
import type { DayTotals, EnergyUnit } from './types.ts';

export type GoalEnergy = { value: Decimal; unit: EnergyUnit };
export type FoodGoal = {
  id: Uuid;
  clientId: AccountId;
  /** The client for her own goal; the trainer's id for a trainer's goal. */
  setBy: AccountId;
  energy: GoalEnergy;
  proteinG: Decimal | null;
  fatG: Decimal | null;
  carbohydrateG: Decimal | null;
  effectiveFrom: CivilDate;
  revision: number;
};
export type GoalInput = {
  energy: GoalEnergy;
  proteinG?: Decimal;
  fatG?: Decimal;
  carbohydrateG?: Decimal;
  effectiveFrom: CivilDate;
};
export type GoalField = 'energy' | 'proteinG' | 'fatG' | 'carbohydrateG' | 'effectiveFrom' | 'clientId';
export type GoalError = Invalid<GoalField> | Denied | CommonCommandError;

/** The goal form as typed. */
export type GoalDraft = {
  energy: string;
  unit: EnergyUnit | null;
  proteinG: string;
  fatG: string;
  carbohydrateG: string;
  effectiveFrom: string;
};

const ZERO = '0' as Decimal;
const optional = (raw: string): Result<Decimal | null, null> => {
  if (raw.trim() === '') return ok(null);
  const parsed = parseDecimalRo(raw);
  return parsed.ok && compareDecimals(parsed.value, ZERO) >= 0 ? ok(parsed.value) : err(null);
};

/** Energy above zero in a chosen unit, macros empty or zero and up, a start date: else every failing field (QG-15). */
export function validateGoalInput(draft: GoalDraft): Result<GoalInput, Invalid<GoalField>[]> {
  const problems: Invalid<GoalField>[] = [];
  const energy = parseDecimalRo(draft.energy);
  if (!energy.ok || compareDecimals(energy.value, ZERO) <= 0 || draft.unit === null)
    problems.push({ kind: 'invalid', field: 'energy', code: 'required_positive' });
  const macros = {
    proteinG: optional(draft.proteinG),
    fatG: optional(draft.fatG),
    carbohydrateG: optional(draft.carbohydrateG),
  };
  for (const [field, value] of Object.entries(macros) as [GoalField, Result<Decimal | null, null>][]) {
    if (!value.ok) problems.push({ kind: 'invalid', field, code: 'non_negative' });
  }
  const from = parseCivilDate(draft.effectiveFrom);
  if (!from.ok) problems.push({ kind: 'invalid', field: 'effectiveFrom', code: 'required' });
  if (problems.length > 0 || !energy.ok || draft.unit === null || !from.ok) return err(problems);
  const value = (m: Result<Decimal | null, null>): Decimal | undefined =>
    m.ok && m.value !== null ? m.value : undefined;
  const protein = value(macros.proteinG);
  const fat = value(macros.fatG);
  const carbs = value(macros.carbohydrateG);
  return ok({
    energy: { value: energy.value, unit: draft.unit },
    ...(protein === undefined ? {} : { proteinG: protein }),
    ...(fat === undefined ? {} : { fatG: fat }),
    ...(carbs === undefined ? {} : { carbohydrateG: carbs }),
    effectiveFrom: from.value,
  });
}

/** C-FO-26: the latest goal that starts on or before the date, optionally only the client's or only the trainer's. */
export function resolveGoal(input: {
  goals: ReadonlyArray<FoodGoal>;
  date: CivilDate;
  setBy?: 'client' | 'trainer';
}): FoodGoal | null {
  const eligible = input.goals.filter(
    (goal) =>
      goal.effectiveFrom <= input.date &&
      (input.setBy === undefined || (input.setBy === 'client') === (goal.setBy === goal.clientId)),
  );
  eligible.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  return eligible[0] ?? null;
}

/** C-FO-27: the day's logged energy against the goal in the goal's unit; null when the day has no line in that unit. */
export function goalProgress(input: {
  goal: FoodGoal;
  totals: DayTotals;
}): { unit: EnergyUnit; total: Decimal; goal: Decimal } | null {
  const line = input.totals.lines.find((l) => l.unit === input.goal.energy.unit && l.entryCount > 0);
  return line ? { unit: line.unit, total: line.totalUnrounded, goal: input.goal.energy.value } : null;
}
