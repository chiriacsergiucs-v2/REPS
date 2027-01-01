// Setup wizard preset rules: calories, macros, water and exclusions (docs/flow-02/wizard-starter-content.md §1-2, a
// draft not reviewed by a professional; activity factors are the calculator's five, owner decision 2027-01-01). Pure:
// nothing is stored or logged. The result is a proposal the user accepts, never a silent change.
import { addDecimals, compareDecimals, divideRounded, multiplyDecimals, type Decimal } from '@reps/shared/decimal';
import { basalMetabolicRate, type ActivityFactor, type BodySex } from './body-stats.ts';

export type WizardGoal = 'lose' | 'maintain' | 'gain';
export type WizardFocus = 'food' | 'training' | 'both';
export type WizardLevel = 'beginner' | 'intermediate' | 'advanced';

/** The wizard's answers; `null` is a skipped one. A skipped screening question counts as yes. */
export type WizardProfile = {
  sex: BodySex | null;
  ageYears: number | null;
  heightCm: Decimal | null;
  weightKg: Decimal | null;
  activityFactor: ActivityFactor | null;
  healthFlag: boolean | null;
  goal: WizardGoal | null;
  focus: WizardFocus | null;
  level: WizardLevel | null;
};

export type WizardBlock = 'health' | 'under_age' | 'missing_data';

export type WizardNotice =
  'floor_applied' | 'no_deficit_underweight' | 'no_deficit_bmi_40' | 'no_deficit_age_65' | 'gain_with_high_bmi';

export type WizardTargets = {
  /** Resting energy and maintenance, whole kcal per day. */
  restingKcal: Decimal;
  maintenanceKcal: Decimal;
  /** The proposed daily energy, rounded to 50 kcal. */
  kcal: Decimal;
  proteinG: Decimal;
  fatG: Decimal;
  carbsG: Decimal;
  notices: WizardNotice[];
};

export type WizardProposal = { kind: 'blocked'; reason: WizardBlock } | ({ kind: 'targets' } & WizardTargets);

export const WIZARD_ADULT_AGE = 18;

const KCAL_FLOOR: Readonly<Record<BodySex, Decimal>> = Object.freeze({
  female: '1200' as Decimal,
  male: '1500' as Decimal,
});

/** Drinks only, millilitres per day (EFSA total water 2.0 L and 2.5 L, 80% from drinks). */
const WATER_ML: Readonly<Record<BodySex, number>> = Object.freeze({ female: 1600, male: 2000 });

const d = (value: string): Decimal => value as Decimal;
const larger = (a: Decimal, b: Decimal): Decimal => (compareDecimals(a, b) >= 0 ? a : b);
const smaller = (a: Decimal, b: Decimal): Decimal => (compareDecimals(a, b) <= 0 ? a : b);
const negate = (value: Decimal): Decimal => multiplyDecimals(value, d('-1'));

/** The daily water target in millilitres; `null` when sex or age is unknown or the user is under 18. */
export function wizardWaterMl(profile: Pick<WizardProfile, 'sex' | 'ageYears'>): number | null {
  const { sex, ageYears } = profile;
  return sex === null || ageYears === null || ageYears < WIZARD_ADULT_AGE ? null : WATER_ML[sex];
}

/** Why no calories, meal plan or workouts are offered; `null` when they may be (missing data is not covered). */
export function wizardSafetyBlock(profile: Pick<WizardProfile, 'healthFlag' | 'ageYears'>): WizardBlock | null {
  if (profile.healthFlag !== false) return 'health';
  return profile.ageYears !== null && profile.ageYears < WIZARD_ADULT_AGE ? 'under_age' : null;
}

/** The calorie and macro proposal. A skipped goal is read as "maintain". */
export function wizardProposal(profile: WizardProfile): WizardProposal {
  const blocked = wizardSafetyBlock(profile);
  if (blocked !== null) return { kind: 'blocked', reason: blocked };
  const { sex, ageYears, heightCm, weightKg, activityFactor, focus, level } = profile;
  if (sex === null || ageYears === null || heightCm === null || weightKg === null || activityFactor === null)
    return { kind: 'blocked', reason: 'missing_data' };
  const basal = basalMetabolicRate({ sex, ageYears, heightCm, weightKg });
  if (!basal.ok) return { kind: 'blocked', reason: 'missing_data' };

  const goal = profile.goal ?? 'maintain';
  const maintenance = multiplyDecimals(basal.value, d(activityFactor));
  // BMI against a limit without rounding: weight x 10000 compared with limit x height².
  const heightSquared = multiplyDecimals(heightCm, heightCm);
  const bmiAgainst = (limit: string): number =>
    compareDecimals(multiplyDecimals(weightKg, d('10000')), multiplyDecimals(d(limit), heightSquared));

  const notices: WizardNotice[] = [];
  let target = maintenance;
  if (goal === 'lose') {
    if (bmiAgainst('18.5') < 0) notices.push('no_deficit_underweight');
    if (bmiAgainst('40') >= 0) notices.push('no_deficit_bmi_40');
    if (ageYears >= 65) notices.push('no_deficit_age_65');
    if (notices.length === 0)
      target = addDecimals(maintenance, negate(smaller(d('500'), multiplyDecimals(maintenance, d('0.2')))));
  } else if (goal === 'gain') {
    target = multiplyDecimals(maintenance, d(level === 'advanced' ? '1.05' : '1.1'));
    if (bmiAgainst('25') >= 0) notices.push('gain_with_high_bmi');
  }

  const floor = larger(KCAL_FLOOR[sex], basal.value);
  if (compareDecimals(target, floor) < 0) {
    target = floor;
    notices.push('floor_applied');
  }
  let kcal = multiplyDecimals(divideRounded(target, d('50'), 0), d('50'));
  if (compareDecimals(kcal, floor) < 0) kcal = addDecimals(kcal, d('50'));

  const perKg = focus === 'food' ? '1.2' : goal === 'maintain' ? '1.4' : '1.8';
  // From BMI 30 protein is computed on the weight at BMI 25.
  const proteinG =
    bmiAgainst('30') >= 0
      ? divideRounded(multiplyDecimals(multiplyDecimals(d(perKg), d('25')), heightSquared), d('10000'), 0)
      : divideRounded(multiplyDecimals(d(perKg), weightKg), d('1'), 0);
  const macros = (fatShare: string): { fatG: Decimal; carbsG: Decimal } => {
    const fatG = divideRounded(multiplyDecimals(kcal, d(fatShare)), d('9'), 0);
    const used = addDecimals(multiplyDecimals(proteinG, d('4')), multiplyDecimals(fatG, d('9')));
    return { fatG, carbsG: divideRounded(addDecimals(kcal, negate(used)), d('4'), 0) };
  };
  let split = macros('0.3');
  // Fat drops to 25% when carbohydrate would be under 45% of energy.
  if (compareDecimals(multiplyDecimals(split.carbsG, d('4')), multiplyDecimals(kcal, d('0.45'))) < 0)
    split = macros('0.25');

  return {
    kind: 'targets',
    restingKcal: divideRounded(basal.value, d('1'), 0),
    maintenanceKcal: divideRounded(maintenance, d('1'), 0),
    kcal,
    proteinG,
    ...split,
    notices,
  };
}
