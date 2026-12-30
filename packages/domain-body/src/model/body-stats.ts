// Body-stat estimates (Task 348, PT-705; Question 109). Mifflin-St Jeor basal metabolic rate, body mass index and daily
// calorie need with the owner's activity factors. Pure: nothing is stored or logged, no value is clamped (ADR-012), and
// only the body mass index, a quotient, is rounded, to the places the caller gives.
import { addDecimals, compareDecimals, divideRounded, multiplyDecimals, type Decimal } from '@reps/shared/decimal';
import type { Invalid } from '@reps/shared/errors';
import { err, ok, type Result } from '@reps/shared/result';

export type BodySex = 'male' | 'female';

/** The owner's five activity factors, lowest first. */
export const ACTIVITY_FACTORS = Object.freeze(['1.2', '1.375', '1.55', '1.725', '1.9'] as const);
export type ActivityFactor = (typeof ACTIVITY_FACTORS)[number];

export type BodyStatsInput = {
  ageYears: number;
  heightCm: Decimal;
  weightKg: Decimal;
  sex: BodySex;
  activityFactor: ActivityFactor;
};

export type BodyStatsField = 'ageYears' | 'heightCm' | 'weightKg' | 'sex' | 'activityFactor';
export type BodyStatsError = Invalid<BodyStatsField> | { kind: 'no_estimate' };

const ZERO = '0' as Decimal;
const SEX_OFFSET: Readonly<Record<BodySex, Decimal>> = Object.freeze({
  male: '5' as Decimal,
  female: '-161' as Decimal,
});

const positive = <F extends BodyStatsField>(value: Decimal, field: F): Result<Decimal, Invalid<F>> =>
  compareDecimals(value, ZERO) > 0 ? ok(value) : err({ kind: 'invalid', field, code: 'positive' });

/** Weight in kilograms divided by the square of the height in metres. */
export function bodyMassIndex(
  input: Pick<BodyStatsInput, 'heightCm' | 'weightKg'>,
  places: number,
): Result<Decimal, BodyStatsError> {
  const height = positive(input.heightCm, 'heightCm');
  if (!height.ok) return height;
  const weight = positive(input.weightKg, 'weightKg');
  if (!weight.ok) return weight;
  return ok(
    divideRounded(
      multiplyDecimals(weight.value, '10000' as Decimal),
      multiplyDecimals(height.value, height.value),
      places,
    ),
  );
}

/** Mifflin-St Jeor, in kcal per day. A result of zero or less is refused, never raised to a floor. */
export function basalMetabolicRate(
  input: Omit<BodyStatsInput, 'activityFactor'>,
): Result<Decimal, BodyStatsError> {
  if (!Number.isSafeInteger(input.ageYears) || input.ageYears <= 0)
    return err({ kind: 'invalid', field: 'ageYears', code: 'positive_integer' });
  const height = positive(input.heightCm, 'heightCm');
  if (!height.ok) return height;
  const weight = positive(input.weightKg, 'weightKg');
  if (!weight.ok) return weight;
  if (!Object.hasOwn(SEX_OFFSET, input.sex)) return err({ kind: 'invalid', field: 'sex', code: 'required' });
  const kcal = [
    multiplyDecimals('10' as Decimal, weight.value),
    multiplyDecimals('6.25' as Decimal, height.value),
    multiplyDecimals('-5' as Decimal, String(input.ageYears) as Decimal),
    SEX_OFFSET[input.sex],
  ].reduce(addDecimals);
  return compareDecimals(kcal, ZERO) > 0 ? ok(kcal) : err({ kind: 'no_estimate' });
}

/** The basal metabolic rate times the activity factor, in kcal per day. */
export function dailyEnergyNeed(input: BodyStatsInput): Result<Decimal, BodyStatsError> {
  if (!ACTIVITY_FACTORS.includes(input.activityFactor))
    return err({ kind: 'invalid', field: 'activityFactor', code: 'invalid' });
  const basal = basalMetabolicRate(input);
  return basal.ok ? ok(multiplyDecimals(basal.value, input.activityFactor as Decimal)) : basal;
}
