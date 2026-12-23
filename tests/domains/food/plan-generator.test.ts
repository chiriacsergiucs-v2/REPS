// Task 317: the plan generator over typed inputs (day types, mid-week start, filters and typed errors).
import { describe, expect, test } from 'vitest';
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';
import {
  generatePlan,
  type PlanInput,
  type PlanRecipe,
} from '../../../packages/domain-food/src/model/plan-generator.ts';

const num = (v: string) => v as Decimal;
const recipe = (id: string, mealType: string, extra: Partial<PlanRecipe> = {}): PlanRecipe => ({
  id,
  name: id,
  mealType,
  energyKcal: num('500'),
  proteinG: num('30'),
  carbohydrateG: num('50'),
  fatG: num('20'),
  allergens: [],
  dietTags: [],
  ...extra,
});
const input: PlanInput = {
  today: '2026-12-25' as CivilDate, // a Friday
  targets: { energy: { value: num('2000'), unit: 'kcal' }, proteinG: num('150'), carbohydrateG: num('200') },
  dayTypes: { 1: 'easy', 2: 'easy', 3: 'easy', 4: 'easy', 5: 'hard', 6: 'easy', 7: 'rest' },
  meals: ['breakfast', 'lunch', 'dinner'],
  recipes: [recipe('b', 'breakfast'), recipe('l1', 'lunch'), recipe('l2', 'lunch'), recipe('d', 'dinner')],
  allergens: [],
  dietTags: [],
  places: 1,
};
const errorOf = (change: Partial<PlanInput>) => {
  const result = generatePlan({ ...input, ...change });
  return result.ok ? null : result.error;
};

describe('generatePlan', () => {
  test('starts today, ends on Sunday and scales carbohydrate by day type, fat balancing the energy', () => {
    const result = generatePlan(input);
    if (!result.ok) throw new Error('expected a plan');
    expect(result.value.status).toBe('draft');
    expect(result.value.days.map((d) => [d.date, d.dayType, d.target.carbohydrateG, d.target.fatG])).toEqual([
      ['2026-12-25', 'hard', '240', '48.9'],
      ['2026-12-26', 'easy', '200', '66.7'],
      ['2026-12-27', 'rest', '160', '84.4'],
    ]);
    expect(result.value.days.every((d) => d.target.proteinG === '150' && d.target.energyKcal === '2000')).toBe(true);
    expect(result.value.days.map((d) => d.meals.map((m) => m.id))).toEqual([
      ['b', 'l1', 'd'],
      ['b', 'l2', 'd'],
      ['b', 'l1', 'd'],
    ]);
  });

  test('leaves out an excluded allergen and a recipe without the diet tag', () => {
    const recipes = [
      recipe('b', 'breakfast', { dietTags: ['vegan'] }),
      recipe('milk', 'lunch', { allergens: ['milk'], dietTags: ['vegan'] }),
      recipe('meat', 'lunch'),
      recipe('soy', 'lunch', { dietTags: ['vegan'] }),
      recipe('d', 'dinner', { dietTags: ['vegan'] }),
    ];
    const result = generatePlan({ ...input, recipes, allergens: ['milk'], dietTags: ['vegan'] });
    expect(result.ok && result.value.days.every((d) => d.meals[1]?.id === 'soy')).toBe(true);
  });

  test('returns typed errors and no default', () => {
    expect(errorOf({ targets: { ...input.targets, energy: null } })).toEqual({
      kind: 'missing_target',
      field: 'energy',
    });
    expect(errorOf({ targets: { ...input.targets, proteinG: null } })).toMatchObject({ field: 'proteinG' });
    expect(errorOf({ targets: { ...input.targets, carbohydrateG: null } })).toMatchObject({ field: 'carbohydrateG' });
    expect(errorOf({ targets: { ...input.targets, energy: { value: num('8000'), unit: 'kJ' } } })).toEqual({
      kind: 'unit_not_supported',
    });
    expect(errorOf({ targets: { ...input.targets, energy: { value: num('1000'), unit: 'kcal' } } })).toEqual({
      kind: 'target_conflict',
      dayType: 'hard',
    });
    expect(errorOf({ meals: ['breakfast', 'lunch'] })).toMatchObject({ kind: 'invalid', field: 'meals' });
    expect(errorOf({ recipes: [] })).toEqual({ kind: 'no_recipes' });
    expect(errorOf({ meals: ['breakfast', 'lunch', 'snack'] })).toEqual({
      kind: 'no_recipe_for_meal',
      mealType: 'snack',
    });
  });
});
