// F-093..F-095 pure model checks: T-266 (nutrient validation), T-274 (resolveGoal), T-275 (goalProgress), T-283
// (resolveTarget) and the validators of the goal and target forms (AC-F093-02, AC-F095-02).
import { describe, expect, test } from 'vitest';
import {
  formatAmount,
  goalProgress,
  resolveGoal,
  resolveTarget,
  targetUnit,
  validateFoodEntryInput,
  validateGoalInput,
  validateTargetInput,
  weekdayOf,
  type FoodGoal,
  type LabelEntryDraft,
  type NutrientTarget,
} from '../../../apps/web/src/domains/food/model/index.ts';
import type { Decimal } from '../../../apps/web/src/shared/decimal.ts';
import type { AccountId, Uuid } from '../../../apps/web/src/shared/ids.ts';
import type { CivilDate } from '../../../apps/web/src/shared/time.ts';

const CLIENT = '00000000-0000-4000-8000-0000000000c1' as AccountId;
const TRAINER = '00000000-0000-4000-8000-0000000000a1' as AccountId;
const d = (s: string) => s as CivilDate;
const dec = (s: string) => s as Decimal;

const label = (over: Partial<LabelEntryDraft> = {}): LabelEntryDraft => ({
  route: 'manual',
  foodName: 'Iaurt',
  labelEnergyValue: '60',
  energyUnit: 'kcal',
  basis: 'per_100_g',
  preparationState: 'not_stated',
  weighedPrepared: false,
  portionQuantity: '150',
  portionMeasure: null,
  journalDate: '2026-12-08',
  entryZone: 'Europe/Bucharest',
  copiedFrom: null,
  ...over,
});

describe('T-266 nutrient values on the label draft', () => {
  test('entered values are carried per basis; empty fields are left out, never 0', () => {
    const r = validateFoodEntryInput(label({ nutrients: { fibre: '2,5', sodium: '120', sugars: '' } }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value).toMatchObject({ fibrePerBasis: '2.5', sodiumPerBasis: '120' });
      expect(r.value).not.toHaveProperty('sugarsPerBasis');
      expect(r.value).not.toHaveProperty('saltPerBasis');
    }
  });

  test('a negative or non-numeric value names its field and is not repaired', () => {
    const r = validateFoodEntryInput(label({ nutrients: { salt: '-1', saturatedFat: 'abc' } }));
    expect(r.ok).toBe(false);
    if (!r.ok)
      expect(r.error).toEqual(
        expect.arrayContaining([
          { kind: 'invalid', field: 'salt', code: 'non_negative' },
          { kind: 'invalid', field: 'saturatedFat', code: 'non_negative' },
        ]),
      );
  });

  test('zero is a value', () => {
    const r = validateFoodEntryInput(label({ nutrients: { cholesterol: '0' } }));
    expect(r.ok && r.value).toMatchObject({ cholesterolPerBasis: '0' });
  });

  test('formatAmount keeps one decimal with the ro-RO comma', () => {
    expect(formatAmount(dec('2.5'))).toBe('2,5');
    expect(formatAmount(dec('3'))).toBe('3');
    expect(formatAmount(dec('0.25'))).toBe('0,3');
  });
});

const goal = (over: Partial<FoodGoal>): FoodGoal => ({
  id: '00000000-0000-4000-8000-000000000001' as Uuid,
  clientId: CLIENT,
  setBy: CLIENT,
  energy: { value: dec('2000'), unit: 'kcal' },
  proteinG: null,
  fatG: null,
  carbohydrateG: null,
  effectiveFrom: d('2026-12-01'),
  revision: 1,
  ...over,
});

describe('goal form', () => {
  const draft = {
    energy: '2000',
    unit: 'kcal' as const,
    proteinG: '',
    fatG: '',
    carbohydrateG: '',
    effectiveFrom: '2026-12-08',
  };
  test('AC-F093-02 energy and unit and date make a goal; empty macros are left out', () => {
    expect(validateGoalInput(draft)).toEqual({
      ok: true,
      value: { energy: { value: '2000', unit: 'kcal' }, effectiveFrom: '2026-12-08' },
    });
  });
  test('every failing field is named; macros may be 0 but not negative', () => {
    const r = validateGoalInput({ ...draft, energy: '0', unit: null, proteinG: '-1', fatG: '0', effectiveFrom: '' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.map((p) => `${p.field}:${p.code}`).sort()).toEqual([
        'effectiveFrom:required',
        'energy:required_positive',
        'proteinG:non_negative',
      ]);
    }
  });
});

describe('T-274 resolveGoal', () => {
  const goals = [
    goal({ id: '1' as Uuid, effectiveFrom: d('2026-11-01'), energy: { value: dec('1800'), unit: 'kcal' } }),
    goal({ id: '2' as Uuid, effectiveFrom: d('2026-12-01') }),
    goal({ id: '3' as Uuid, effectiveFrom: d('2026-12-10'), energy: { value: dec('2200'), unit: 'kcal' } }),
    goal({ id: '4' as Uuid, setBy: TRAINER, effectiveFrom: d('2026-12-05') }),
  ];
  test('the latest goal that starts on or before the date wins', () => {
    expect(resolveGoal({ goals, date: d('2026-12-08') })?.id).toBe('4');
    expect(resolveGoal({ goals, date: d('2026-12-10') })?.id).toBe('3');
    expect(resolveGoal({ goals, date: d('2026-11-15') })?.id).toBe('1');
  });
  test('no goal before the first start date', () => {
    expect(resolveGoal({ goals, date: d('2026-10-31') })).toBeNull();
  });
  test('client-set and trainer-set goals resolve separately', () => {
    expect(resolveGoal({ goals, date: d('2026-12-08'), setBy: 'client' })?.id).toBe('2');
    expect(resolveGoal({ goals, date: d('2026-12-08'), setBy: 'trainer' })?.id).toBe('4');
    expect(resolveGoal({ goals, date: d('2026-12-01'), setBy: 'trainer' })).toBeNull();
  });
});

describe('T-275 goalProgress', () => {
  const totals = (unit: 'kcal' | 'kJ', n: number) => ({
    journalDate: d('2026-12-08'),
    lines: [{ unit, totalUnrounded: dec('1500'), entryCount: n }],
  });
  test('same unit: total against goal', () => {
    expect(goalProgress({ goal: goal({}), totals: totals('kcal', 2) })).toEqual({
      unit: 'kcal',
      total: '1500',
      goal: '2000',
    });
  });
  test('a day logged only in the other unit shows no progress; nothing is converted', () => {
    expect(goalProgress({ goal: goal({}), totals: totals('kJ', 2) })).toBeNull();
  });
  test('an empty day shows no progress', () => {
    expect(goalProgress({ goal: goal({}), totals: { journalDate: d('2026-12-08'), lines: [] } })).toBeNull();
  });
});

const target = (over: Partial<NutrientTarget>): NutrientTarget => ({
  id: '1' as Uuid,
  clientId: CLIENT,
  nutrient: 'fibre',
  amount: dec('25'),
  unit: 'g',
  weekday: null,
  effectiveFrom: d('2026-12-01'),
  revision: 1,
  ...over,
});

describe('target form', () => {
  test('the unit follows the nutrient', () => {
    expect(targetUnit('water')).toBe('ml');
    expect(targetUnit('sodium')).toBe('mg');
    expect(targetUnit('salt')).toBe('g');
  });
  test('AC-F095-02 valid draft; empty weekday means every day', () => {
    expect(
      validateTargetInput({ nutrient: 'sodium', amount: '2000', weekday: '', effectiveFrom: '2026-12-08' }),
    ).toEqual({
      ok: true,
      value: { nutrient: 'sodium', amount: '2000', unit: 'mg', effectiveFrom: '2026-12-08' },
    });
    const r = validateTargetInput({ nutrient: 'water', amount: '2500', weekday: '3', effectiveFrom: '2026-12-08' });
    expect(r.ok && r.value.weekday).toBe(3);
  });
  test('failing fields are named', () => {
    const r = validateTargetInput({ nutrient: null, amount: '0', weekday: '8', effectiveFrom: 'x' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.map((p) => p.field).sort()).toEqual(['amount', 'effectiveFrom', 'nutrient', 'weekday']);
  });
});

describe('T-283 resolveTarget', () => {
  // 2026-12-08 is a Tuesday (2).
  test('weekdayOf counts Monday as 1 and Sunday as 7', () => {
    expect(weekdayOf(d('2026-12-08'))).toBe(2);
    expect(weekdayOf(d('2026-12-13'))).toBe(7);
    expect(weekdayOf(d('2026-12-14'))).toBe(1);
  });
  test('a weekday target wins over an every-day target, even an older one', () => {
    const targets = [
      target({ id: 'a' as Uuid, amount: dec('25'), effectiveFrom: d('2026-12-05') }),
      target({ id: 'b' as Uuid, amount: dec('30'), weekday: 2, effectiveFrom: d('2026-12-01') }),
    ];
    expect(resolveTarget({ targets, nutrient: 'fibre', date: d('2026-12-08') })?.id).toBe('b');
    expect(resolveTarget({ targets, nutrient: 'fibre', date: d('2026-12-09') })?.id).toBe('a');
  });
  test('latest start wins within the same kind; other nutrients and later starts are ignored', () => {
    const targets = [
      target({ id: 'a' as Uuid, effectiveFrom: d('2026-11-01') }),
      target({ id: 'b' as Uuid, effectiveFrom: d('2026-12-02') }),
      target({ id: 'c' as Uuid, effectiveFrom: d('2026-12-20') }),
      target({ id: 'd' as Uuid, nutrient: 'sodium', unit: 'mg' }),
    ];
    expect(resolveTarget({ targets, nutrient: 'fibre', date: d('2026-12-08') })?.id).toBe('b');
    expect(resolveTarget({ targets, nutrient: 'sugars', date: d('2026-12-08') })).toBeNull();
    expect(resolveTarget({ targets, nutrient: 'fibre', date: d('2026-10-01') })).toBeNull();
  });
});
