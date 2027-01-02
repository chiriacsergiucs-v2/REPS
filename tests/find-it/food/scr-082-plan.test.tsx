// SCR-082 Weekly meal plan (Task 172, F-109): a save the server applied but never confirmed. The focus reload then reads
// the added meal back; the screen must show it once, take no more meals, and resend the same input under the same id.
// Question 859: locked meals are not sent with a save, and SCR-086 unlocks one.
import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { MealPlan, MealPlanInput } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import { tRecipe } from '@reps/i18n/food-recipe';
import { weekStartOf } from '@reps/domain-food/model';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/food.ts';

const hold = vi.hoisted(() => ({ plans: [] as unknown[], savePlan: vi.fn(), unlockItem: vi.fn() }));
const SLOT = 'bbbbbbbb-1111-4000-8000-000000000001';
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => {
  const slot = { id: 'bbbbbbbb-1111-4000-8000-000000000001', label: 'Mic dejun', position: 1, revision: 1 };
  const answer = (value: unknown) => async () => ({ ok: true, value });
  return {
    ...(await original<Record<string, unknown>>()),
    foodPlans: {
      listPlans: async () => ({ ok: true, value: [...hold.plans] }),
      listItemEnergy: async () => ({ ok: true, value: [] }),
      savePlan: hold.savePlan,
      unlockItem: hold.unlockItem,
    },
    foodPersonalFoods: { listPersonalFoods: answer([]) },
    foodRecipes: {
      listSummaries: async () => ({ ok: true, value: [] }),
      listRecipes: answer([
        {
          id: 'cccccccc-1111-4000-8000-000000000001',
          name: 'Terci',
          ingredients: [],
          batchWeightGrams: '500',
          cookMinutes: null,
          costLevel: null,
        },
      ]),
    },
    foodMealSlots: { listMealSlots: answer([slot]) },
  };
});

const applied = (input: MealPlanInput): MealPlan =>
  ({
    id: 'aaaaaaaa-1111-4000-8000-000000000001' as Uuid,
    weekStart: input.weekStart,
    status: 'active',
    revision: 1,
    items: input.items.map((item, i) => ({ ...item, id: `item-${i}`, locked: false, foodId: null })),
  }) as unknown as MealPlan;

// The week list alone: the generator form under it also names each recipe.
const inWeek = () => within(screen.getByRole('list', { name: tPlan('food.plan.days') }));

beforeEach(() => {
  hold.plans = [];
  hold.savePlan.mockReset().mockImplementationOnce(async (input: MealPlanInput) => {
    hold.plans = [applied(input)];
    return err({ kind: 'unconfirmed' });
  });
  hold.savePlan.mockImplementation(async (input: MealPlanInput) => ok(applied(input)));
});

describe('SCR-082 an unconfirmed save', () => {
  test('a focus reload shows the added meal once and Save resends the same input under the same id', async () => {
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT });
    const add = () => screen.getByRole('button', { name: tPlan('food.plan.add') });
    await screen.findByRole('button', { name: tPlan('food.plan.save') });
    await user.click(add());
    await user.click(screen.getByRole('radio', { name: 'Terci' }));
    await user.click(screen.getByRole('radio', { name: 'Mic dejun' }));
    await user.click(screen.getByRole('checkbox', { name: t('food.weekday.1') }));
    await user.type(screen.getByRole('textbox', { name: new RegExp(t('food.detail.portion')) }), '250');
    await user.click(screen.getAllByRole('button', { name: tPlan('food.plan.add') }).at(-1) as HTMLElement);
    const save = screen.getByRole('button', { name: tPlan('food.plan.save') });
    await user.click(save);
    window.dispatchEvent(new Event('focus'));
    await waitFor(() => expect(inWeek().getAllByText(/Terci/)).toHaveLength(1));
    expect(inWeek().queryByText('Terci · Terci')).toBeNull();
    expect(add().getAttribute('aria-disabled')).toBe('true');
    await user.click(save);
    await waitFor(() => expect(hold.savePlan).toHaveBeenCalledTimes(2));
    expect(hold.savePlan.mock.calls[1]?.[0]).toEqual(hold.savePlan.mock.calls[0]?.[0]);
    expect(hold.savePlan.mock.calls[1]?.[1]).toEqual(hold.savePlan.mock.calls[0]?.[1]);
    await waitFor(() => expect(add().getAttribute('aria-disabled')).not.toBe('true'));
    expect(inWeek().getByText('Terci')).toBeTruthy();
  });
});

const stored = (id: string, locked: boolean, weekday: number, mealSlotId: string | null = SLOT) => ({
  id,
  locked,
  weekday,
  mealSlotId,
  recipeId: 'cccccccc-1111-4000-8000-000000000001',
  foodId: null,
  portion: '200',
});
const week = (items: unknown[], revision = 2) =>
  ({
    id: 'aaaaaaaa-1111-4000-8000-000000000001',
    weekStart: weekStartOf('2026-12-07' as CivilDate),
    status: 'active',
    revision,
    items,
  }) as unknown as MealPlan;

describe('Question 859 locked meals', () => {
  test('SCR-082 a week with a locked meal saves, and only the unlocked and added meals are sent', async () => {
    // The second locked meal lost its slot; the server keeps it, so it does not block.
    hold.plans = [week([stored('l', true, 2), stored('n', true, 4, null), stored('u', false, 3)])];
    hold.savePlan.mockReset().mockResolvedValue(err({ kind: 'unconfirmed' }));
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, now: '2026-12-07T09:00:00Z' });
    await user.click(await screen.findByRole('button', { name: tPlan('food.plan.add') }));
    await user.click(screen.getByRole('radio', { name: 'Terci' }));
    await user.click(screen.getByRole('radio', { name: 'Mic dejun' }));
    await user.click(screen.getByRole('checkbox', { name: t('food.weekday.1') }));
    await user.type(screen.getByRole('textbox', { name: new RegExp(t('food.detail.portion')) }), '250');
    await user.click(screen.getAllByRole('button', { name: tPlan('food.plan.add') }).at(-1) as HTMLElement);
    await user.click(screen.getByRole('button', { name: tPlan('food.plan.save') }));
    await waitFor(() => expect(hold.savePlan).toHaveBeenCalledTimes(1));
    const sent = hold.savePlan.mock.calls[0]?.[0] as MealPlanInput;
    expect(sent.items.map((item) => item.weekday)).toEqual([3, 1]);
    // While the save is unconfirmed the locked meals stay on screen.
    expect(inWeek().getAllByText('Terci')).toHaveLength(4);
  });

  test('SCR-086 a locked meal is unlocked and its lock button takes the focus', async () => {
    hold.plans = [week([stored('l', true, 1)])];
    hold.unlockItem.mockResolvedValue(ok(week([stored('l', false, 1)], 3)));
    const { user } = renderApp({ route: '/mancare/plan/revizuire', account: CLIENT, now: '2026-12-07T09:00:00Z' });
    const unlock = await screen.findByRole('button', { name: new RegExp(`^${tPlan('food.plan.unlock')}:`) });
    expect(screen.getByText(tPlan('food.plan.locked'))).toBeTruthy();
    await user.click(unlock);
    const lock = await screen.findByRole('button', { name: new RegExp(`^${tPlan('food.plan.lock')}:`) });
    await waitFor(() => expect(document.activeElement).toBe(lock));
    expect(screen.queryByText(tPlan('food.plan.locked'))).toBeNull();
    expect(hold.unlockItem.mock.calls[0]?.[0]).toEqual({
      planId: 'aaaaaaaa-1111-4000-8000-000000000001',
      baseRevision: 2,
      itemId: 'l',
    });
  });
});

describe('SCR-082 add dialog filters (Task 325, F-116)', () => {
  test('a time filter hides a recipe without a cook time, updates the count and is cleared', async () => {
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT });
    await user.click(await screen.findByRole('button', { name: tPlan('food.plan.add') }));
    await user.click(screen.getByRole('radio', { name: 'Terci' }));
    await user.click(screen.getByRole('radio', { name: tRecipe('food.filter.under15') }));
    expect(screen.queryByRole('radio', { name: 'Terci' })).toBeNull();
    expect(screen.getByText(tRecipe('food.filter.optionsShown', { n: '0' }))).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: tRecipe('food.filter.anyTime') }));
    expect((screen.getByRole('radio', { name: 'Terci' }) as HTMLInputElement).checked).toBe(false);
  });
});
