// The weekly plan and budget logic both apps share (ADR-041; F-107, F-109 to F-113).
import { describe, expect, test } from 'vitest';
import {
  addedItems,
  budgetMessage,
  budgetOver,
  buildPlanDraft,
  chosenRecipes,
  dayItems,
  itemName,
  planRowTitle,
  planSaveInput,
  readPlanData,
  trainingWeekOf,
  withAnswers,
  type PlanData,
  type PlanDraftForm,
} from '@reps/app-core/plan';
import type { MealPlan, MealSlot, Recipe } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import type { Decimal } from '@reps/shared/decimal';

const slot = (id: string, position: number) => ({ id, label: id.toUpperCase(), position }) as unknown as MealSlot;
const slots = [slot('b', 1), slot('l', 2), slot('d', 3)];
const recipe = (id: string) => ({ id, name: `R-${id}` }) as unknown as Recipe;
const data = { plans: [], foods: [{ id: 'f', name: 'Iaurt' }], recipes: [recipe('r')], slots } as unknown as PlanData;

describe('plan reads', () => {
  const ok =
    <T>(value: T) =>
    async () => ({ ok: true as const, value });
  const refused = async () => ({ ok: false as const, error: { kind: 'offline' as const } });

  test('the first refusal is the answer', async () => {
    const adapters = {
      plans: { listPlans: ok([]) },
      personalFoods: { listPersonalFoods: refused },
      recipes: { listRecipes: ok([]) },
      mealSlots: { listMealSlots: ok([slot('b', 1)]) },
    };
    const done = await readPlanData(adapters as never, 'a' as AccountId);
    expect(done).toEqual({ ok: false, error: { kind: 'offline' } });
  });

  test('a newer command answer replaces the listed plan, an older one does not', () => {
    const plan = (id: string, revision: number) => ({ id, revision }) as unknown as MealPlan;
    const done = withAnswers([plan('a', 2), plan('b', 2)], [plan('a', 3), plan('b', 1), plan('c', 1)]);
    expect(done.map((p) => [p.id, p.revision])).toEqual([
      ['a', 3],
      ['b', 2],
      ['c', 1],
    ]);
  });
});

describe('plan items', () => {
  test('names come from the recipe or the food; a deleted one has none', () => {
    expect(itemName(data, { recipeId: 'r' as Uuid, foodId: null })).toBe('R-r');
    expect(itemName(data, { recipeId: null, foodId: 'f' as Uuid })).toBe('Iaurt');
    expect(itemName(data, { recipeId: null, foodId: 'gone' as Uuid })).toBe(t('food.entry.unnamed'));
    expect(planRowTitle(data, { mealSlotId: 'b', recipeId: 'r', foodId: null } as never)).toBe('B · R-r');
  });

  test('a day is in meal order, an item of a deleted meal last, then in saved order', () => {
    const item = (weekday: number, mealSlotId: string | null, n: number) =>
      ({ weekday, mealSlotId, n }) as unknown as MealPlan['items'][number] & { n: number };
    const items = [item(1, null, 0), item(1, 'd', 1), item(1, 'b', 2), item(2, 'b', 3), item(1, 'b', 4)];
    expect(dayItems(items, slots, 1).map((i) => (i as unknown as { n: number }).n)).toEqual([2, 4, 1, 0]);
  });

  test('a save keeps the unlocked items as they are and adds the new ones', () => {
    const kept = [
      { id: 'i', locked: false, weekday: 1, mealSlotId: 'b', recipeId: 'r', foodId: null, portion: '200' },
      { id: 'j', locked: false, weekday: 2, mealSlotId: 'l', recipeId: null, foodId: 'f', portion: '100' },
    ] as unknown as MealPlan['items'];
    const week = '2026-12-07' as CivilDate;
    const items = [
      { weekday: 1, mealSlotId: 'b', portion: '200', recipeId: 'r' },
      { weekday: 2, mealSlotId: 'l', portion: '100', foodId: 'f' },
    ];
    expect(planSaveInput(null, week, kept, [])).toEqual({ weekStart: week, items });
    expect(planSaveInput({ id: 'p', revision: 4 } as MealPlan, week, kept, [])).toEqual({
      weekStart: week,
      items,
      planId: 'p',
      baseRevision: 4,
    });
  });
});

describe('addedItems', () => {
  const form = { reference: 'r:r', slot: 'b' as Uuid, days: new Set([3, 1] as const), portion: '1,5' };

  test('one item per chosen day, Monday first', () => {
    expect(addedItems(form)).toEqual({
      ok: true,
      value: [
        { weekday: 1, mealSlotId: 'b', portion: '1.5', recipeId: 'r' },
        { weekday: 3, mealSlotId: 'b', portion: '1.5', recipeId: 'r' },
      ],
    });
    const food = addedItems({ ...form, reference: 'f:f' });
    expect(food.ok && food.value[0]).toMatchObject({ foodId: 'f' });
  });

  test('every refused field has its message', () => {
    const done = addedItems({ reference: null, slot: null, days: new Set(), portion: 'x' });
    expect(done).toEqual({
      ok: false,
      error: {
        reference: tPlan('food.plan.choiceNeeded'),
        slot: tPlan('food.plan.choiceNeeded'),
        days: t('food.routine.needDay'),
        portion: t('form.number'),
      },
    });
    const zero = addedItems({ ...form, portion: '0' });
    expect(!zero.ok && zero.error).toEqual({ portion: t('food.form.portionPositive') });
  });
});

describe('plan draft', () => {
  const week = trainingWeekOf([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, dayType: 'rest' }) as never));
  const form: PlanDraftForm = {
    variant: 'slots',
    grid: false,
    goal: null,
    start: '2026-12-07' as CivilDate,
    dayTypes: week,
    targets: { energy: '2000', protein: '100', carbs: '200' },
    off: new Set(),
    chosen: new Set(),
    portions: {},
    slots,
    recipes: [recipe('r')],
  };
  const refused = (over: Partial<PlanDraftForm>) => {
    const done = buildPlanDraft({ ...form, ...over });
    return done.ok ? null : done.error;
  };

  test('a weekday without a day type is never assumed to be rest', () => {
    expect(trainingWeekOf([])).toEqual({});
    expect(refused({ dayTypes: {} })).toBe(tPlan('food.plan.generate.needDayTypes'));
  });

  test('refusals say what is missing', () => {
    expect(refused({ targets: { energy: '', protein: '1', carbs: '1' } })).toBe(
      tPlan('food.plan.generate.needTargets'),
    );
    expect(refused({ variant: 'goal' })).toBe(tPlan('food.plan.generate.noGoal'));
    expect(refused({})).toBe(tPlan('food.plan.generate.noRecipes'));
    expect(refused({ chosen: new Set(['b r']) })).toBe(tPlan('food.plan.generate.noRecipeFor', { meal: 'L' }));
  });

  test('a complete form gives the draft once every chosen recipe has its portion', () => {
    const chosen = new Set(['b r', 'l r', 'd r']);
    expect(refused({ chosen })).toBe(tPlan('food.plan.generate.needPortions'));
    const done = buildPlanDraft({ ...form, chosen, portions: { r: '300' } });
    if (!done.ok) throw new Error(done.error);
    expect(done.value.input.items.length).toBeGreaterThan(0);
    expect(done.value.input.items.every((i) => i.portion === ('300' as Decimal))).toBe(true);
  });

  test('only recipes chosen for a meal are listed', () => {
    expect(chosenRecipes([recipe('r'), recipe('s')], slots, new Set(['l s'])).map((r) => r.id)).toEqual(['s']);
  });
});

describe('weekly budget', () => {
  const remaining = (over: boolean, value: string) => ({ kind: 'budget', over, remaining: value }) as never;

  test('over only when the shown whole number is above zero', () => {
    expect(budgetOver(remaining(true, '-120'))).toEqual({ over: true, shown: '120' });
    expect(budgetOver(remaining(true, '-0.4'))).toEqual({ over: false, shown: '0' });
    expect(budgetOver(remaining(false, '50'))).toEqual({ over: false, shown: '0' });
    expect(budgetOver(null)).toEqual({ over: false, shown: '0' });
  });

  test.each([
    ['offline', 'error.offlineWrite'],
    ['invalid', 'food.budget.invalid'],
    ['unconfirmed', 'food.form.unconfirmed'],
    ['unauthenticated', 'error.generic'],
  ])('a %s save is %s', (kind, key) => expect(budgetMessage({ kind })).toBe(key));
});
