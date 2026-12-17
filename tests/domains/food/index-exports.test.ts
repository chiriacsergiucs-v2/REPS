// Task 750 (planning/test-gaps.md row 745): the additive exports of @reps/domain-food's root index, added for the native
// food screens (Task 745, Task 741). Asserts the public surface and one representative behaviour each, not the internals.
import { describe, expect, test } from 'vitest';
import * as food from '@reps/domain-food';
import type { DayMacros, DayTotals, FoodEntry } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';

const DAY = '2026-12-08' as CivilDate;
const D = (v: string) => v as Decimal;

describe('@reps/domain-food root index, additive exports (Task 745)', () => {
  test('every additive value export exists', () => {
    for (const name of [
      'addRepeatDate',
      'BASIS_MEASURE',
      'draftFromEntry',
      'macroBreakdown',
      'macroSummary',
      'NUTRIENT_UNIT',
      'readDecimal',
      'REPEAT_MAX_DATES',
      'TARGET_NUTRIENTS',
      'foodData',
      'foodTrainerReads',
    ] as const) {
      expect(food[name], name).toBeDefined();
    }
  });

  test('the data ports expose their commands and reads', () => {
    expect(typeof food.foodData.saveFoodEntry).toBe('function');
    expect(typeof food.foodData.reviseFoodEntry).toBe('function');
    expect(typeof food.foodData.deleteFoodEntry).toBe('function');
    expect(typeof food.foodTrainerReads.getClientFoodDay).toBe('function');
    expect(typeof food.foodTrainerReads.getClientGoals).toBe('function');
    expect(typeof food.foodTrainerReads.saveTrainerGoal).toBe('function');
  });

  test('BASIS_MEASURE gives each basis its portion measure', () => {
    expect(food.BASIS_MEASURE).toEqual({ per_100_g: 'g', per_100_ml: 'mL', per_serving: 'serving' });
  });

  test('NUTRIENT_UNIT and TARGET_NUTRIENTS: units follow the nutrient and targets add water', () => {
    expect(food.NUTRIENT_UNIT.fibre).toBe('g');
    expect(food.NUTRIENT_UNIT.sodium).toBe('mg');
    expect(food.NUTRIENT_UNIT.cholesterol).toBe('mg');
    expect(food.TARGET_NUTRIENTS).toEqual([...food.NUTRIENT_KEYS, 'water']);
  });

  test('readDecimal reads a Romanian decimal and answers null for text that is not one', () => {
    expect(food.readDecimal('2,5')).toBe('2.5');
    expect(food.readDecimal('abc')).toBeNull();
    expect(food.readDecimal('')).toBeNull();
  });

  test('addRepeatDate adds sorted, refuses the source day, a duplicate and an eighth date', () => {
    const source = '2026-12-07' as CivilDate;
    const a = '2026-12-10' as CivilDate;
    const b = '2026-12-09' as CivilDate;
    const first = food.addRepeatDate([], source, a);
    expect(first).toEqual({ ok: true, value: [a] });
    expect(food.addRepeatDate([a], source, b)).toEqual({ ok: true, value: [b, a] });
    expect(food.addRepeatDate([a], source, source)).toEqual({ ok: false, error: 'source_day' });
    expect(food.addRepeatDate([a], source, a)).toEqual({ ok: false, error: 'duplicate' });
    expect(food.REPEAT_MAX_DATES).toBe(7);
    const full = Array.from({ length: food.REPEAT_MAX_DATES }, (_, i) => `2026-12-${10 + i}` as CivilDate);
    expect(food.addRepeatDate(full, source, '2026-12-30' as CivilDate)).toEqual({ ok: false, error: 'too_many' });
  });

  const macros: DayMacros = {
    journalDate: DAY,
    lines: [
      { macro: 'carbohydrate', total: D('10'), entriesWithValue: 1, entriesWithout: 0 },
      { macro: 'protein', total: D('0'), entriesWithValue: 0, entriesWithout: 2 },
      { macro: 'fat', total: D('10'), entriesWithValue: 1, entriesWithout: 0 },
    ],
  };
  const kcal: DayTotals = { journalDate: DAY, lines: [{ unit: 'kcal', totalUnrounded: D('170'), entryCount: 3 }] };

  test('macroSummary keeps the macro order and reads a macro no entry carries as unknown, never 0', () => {
    expect(food.macroSummary(macros)).toEqual([
      { macro: 'carbohydrate', total: '10', entriesWithout: 0 },
      { macro: 'protein', total: null, entriesWithout: 2 },
      { macro: 'fat', total: '10', entriesWithout: 0 },
    ]);
    expect(food.macroSummary({ journalDate: DAY, lines: [] })).toEqual([]);
  });

  test('macroBreakdown is null for a day with no macros and flags an incomplete day', () => {
    expect(food.macroBreakdown({ journalDate: DAY, lines: [] }, kcal)).toBeNull();
    const result = food.macroBreakdown(macros, kcal);
    expect(result?.incomplete).toBe(true);
    expect(result?.lines).toHaveLength(3);
  });

  test('macroBreakdown gives the energy shares of a complete day', () => {
    const complete: DayMacros = {
      journalDate: DAY,
      lines: (['carbohydrate', 'protein', 'fat'] as const).map((macro) => ({
        macro,
        total: D('10'),
        entriesWithValue: 1,
        entriesWithout: 0,
      })),
    };
    const result = food.macroBreakdown(complete, kcal);
    expect(result?.incomplete).toBe(false);
    expect(result?.shares).toEqual({
      kind: 'shares',
      values: [
        { macro: 'carbohydrate', energy: '40', percent: 24 },
        { macro: 'protein', energy: '40', percent: 24 },
        { macro: 'fat', energy: '90', percent: 53 },
      ],
    });
  });

  test('draftFromEntry turns a stored entry into the form draft with the typed values', () => {
    const entry: FoodEntry = {
      id: '11111111-0000-4000-8000-000000000001' as Uuid,
      clientId: '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId,
      route: 'manual',
      foodName: 'Iaurt natural',
      labelEnergyValue: D('60'),
      energyUnit: 'kcal',
      basis: 'per_100_g',
      preparationState: 'not_stated',
      portionQuantity: D('150'),
      portionMeasure: 'g',
      energyValue: D('90'),
      proteinPerBasis: null,
      fatPerBasis: null,
      carbohydratePerBasis: null,
      fibrePerBasis: null,
      sugarsPerBasis: null,
      saltPerBasis: null,
      saturatedFatPerBasis: null,
      cholesterolPerBasis: null,
      sodiumPerBasis: null,
      journalDate: DAY,
      entryZone: 'Europe/Bucharest' as IanaZone,
      copiedFrom: null,
      replacedBy: null,
      recordedAt: '2026-12-08T08:00:00.000Z' as Instant,
      updatedAt: null,
      deletedAt: null,
      revision: 3,
    };
    expect(food.draftFromEntry(entry)).toMatchObject({
      route: 'manual',
      foodName: 'Iaurt natural',
      labelEnergyValue: '60',
      energyUnit: 'kcal',
      basis: 'per_100_g',
      portionQuantity: '150',
      portionMeasure: 'g',
      journalDate: DAY,
      weighedPrepared: false,
    });
  });
});
