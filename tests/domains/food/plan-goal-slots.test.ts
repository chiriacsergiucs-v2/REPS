// Tasks 320 and 321: the generator from a goal, the planned weekday and meal pairs, and the stored slot selection.
import { describe, expect, test } from 'vitest';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import type { FoodGoal } from '../../../packages/domain-food/src/model/goals.ts';
import {
  draftToPlanInput,
  generatePlan,
  generatePlanFromGoal,
  type GoalPlanInput,
  type PlanInput,
  type PlanRecipe,
} from '../../../packages/domain-food/src/model/plan-generator.ts';

const num = (v: string) => v as Decimal;
const recipe = (id: string, mealType: string): PlanRecipe => ({
  id,
  name: id,
  mealType,
  allergens: [],
  dietTags: [],
});
const base = {
  today: '2026-12-26' as CivilDate, // a Saturday
  meals: ['breakfast', 'lunch', 'dinner'],
  recipes: [recipe('b', 'breakfast'), recipe('l', 'lunch'), recipe('d', 'dinner')],
  allergens: [],
  dietTags: [],
  places: 1,
};
const dayTypes: PlanInput['dayTypes'] = { 1: 'easy', 2: 'easy', 3: 'easy', 4: 'easy', 5: 'easy', 6: 'hard', 7: 'rest' };
const goal: FoodGoal = {
  id: 'g' as Uuid,
  clientId: 'c' as FoodGoal['clientId'],
  setBy: 'c' as FoodGoal['setBy'],
  energy: { value: num('2000'), unit: 'kcal' },
  proteinG: num('150'),
  fatG: num('10'),
  carbohydrateG: num('200'),
  effectiveFrom: '2026-12-01' as CivilDate,
  revision: 1,
};
const fromGoal = (change: Partial<GoalPlanInput> = {}) => generatePlanFromGoal({ ...base, goal, dayTypes, ...change });
const errorOf = (change: Partial<GoalPlanInput>) => {
  const result = fromGoal(change);
  return result.ok ? null : result.error;
};

describe('generatePlanFromGoal (Task 321)', () => {
  test('the goal amounts are the targets, scaled only by the day type rule', () => {
    const result = fromGoal();
    if (!result.ok) throw new Error('expected a plan');
    expect(result.value.status).toBe('draft');
    expect(result.value.days.map((d) => d.target)).toEqual([
      { energyKcal: '2000', proteinG: '150', carbohydrateG: '240', fatG: '48.9' },
      { energyKcal: '2000', proteinG: '150', carbohydrateG: '160', fatG: '84.4' },
    ]);
  });

  test('no rule, no goal, an incomplete goal and a kJ goal are typed errors with no plan', () => {
    expect(errorOf({ dayTypes: null })).toEqual({ kind: 'rule_missing' });
    expect(errorOf({ goal: null })).toEqual({ kind: 'missing_target', field: 'energy' });
    expect(errorOf({ goal: { ...goal, proteinG: null } })).toEqual({ kind: 'missing_target', field: 'proteinG' });
    expect(errorOf({ goal: { ...goal, carbohydrateG: null } })).toEqual({
      kind: 'missing_target',
      field: 'carbohydrateG',
    });
    expect(errorOf({ goal: { ...goal, energy: { value: num('8000'), unit: 'kJ' } } })).toEqual({
      kind: 'unit_not_supported',
    });
  });
});

const input: PlanInput = {
  ...base,
  dayTypes,
  targets: { energy: goal.energy, proteinG: goal.proteinG, carbohydrateG: goal.carbohydrateG },
};

describe('PlanInput.planned (Task 320)', () => {
  test('meals are generated only for the selected pairs, each with its meal index', () => {
    const result = generatePlan({
      ...input,
      planned: [
        { weekday: 6, meal: 2 },
        { weekday: 7, meal: 1 },
        { weekday: 7, meal: 2 },
        { weekday: 1, meal: 0 }, // before today: not part of this plan
      ],
    });
    if (!result.ok) throw new Error('expected a plan');
    expect(result.value.days.map((d) => [d.meals.map((m) => m.id), d.mealIndexes])).toEqual([
      [['d'], [2]],
      [
        ['l', 'd'],
        [1, 2],
      ],
    ]);
  });

  test('a meal that is never planned needs no recipe; a planned one does', () => {
    const recipes = [recipe('l', 'lunch')];
    expect(generatePlan({ ...input, recipes, planned: [{ weekday: 6, meal: 1 }] }).ok).toBe(true);
    const missing = generatePlan({ ...input, recipes, planned: [{ weekday: 6, meal: 0 }] });
    expect(!missing.ok && missing.error).toEqual({ kind: 'no_recipe_for_meal', mealType: 'breakfast' });
  });

  test('a selection without any day of the plan is refused', () => {
    for (const planned of [[], [{ weekday: 1 as const, meal: 0 }]]) {
      const result = generatePlan({ ...input, planned });
      expect(!result.ok && result.error).toEqual({ kind: 'invalid', field: 'meals', code: 'none_planned' });
    }
  });

  test('the stored items take the slot of their meal index, and plannedSlots only when given', () => {
    const draft = generatePlan({ ...input, planned: [{ weekday: 7, meal: 2 }] });
    if (!draft.ok) throw new Error('expected a plan');
    const mealSlotIds = ['s0', 's1', 's2'] as Uuid[];
    const choices = { mealSlotIds, portions: { d: num('300') } };
    const without = draftToPlanInput(draft.value, choices);
    expect(without.ok && without.value.items).toEqual([
      { weekday: 7, mealSlotId: 's2', recipeId: 'd', portion: '300' },
    ]);
    expect(without.ok && 'plannedSlots' in without.value).toBe(false);
    const plannedSlots = [{ weekday: 7 as const, mealSlotId: 's2' as Uuid }];
    const withSlots = draftToPlanInput(draft.value, { ...choices, plannedSlots });
    expect(withSlots.ok && withSlots.value.plannedSlots).toEqual(plannedSlots);
  });
});
