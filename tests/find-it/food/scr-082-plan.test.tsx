// SCR-082 Weekly meal plan (Task 172, F-109): a save the server applied but never confirmed. The focus reload then reads
// the added meal back; the screen must show it once, take no more meals, and resend the same input under the same id.
import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { MealPlan, MealPlanInput } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { CLIENT, renderApp } from '../setup.tsx';

const hold = vi.hoisted(() => ({ plans: [] as unknown[], savePlan: vi.fn() }));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => {
  const slot = { id: 'bbbbbbbb-1111-4000-8000-000000000001', label: 'Mic dejun', position: 1, revision: 1 };
  const answer = (value: unknown) => async () => ({ ok: true, value });
  return {
    ...(await original<Record<string, unknown>>()),
    foodPlans: { listPlans: async () => ({ ok: true, value: [...hold.plans] }), savePlan: hold.savePlan },
    foodPersonalFoods: { listPersonalFoods: answer([]) },
    foodRecipes: { listRecipes: answer([{ id: 'cccccccc-1111-4000-8000-000000000001', name: 'Terci' }]) },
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
    await waitFor(() => expect(screen.getAllByText(/Terci/)).toHaveLength(1));
    expect(screen.queryByText('Terci · Terci')).toBeNull();
    expect(add().getAttribute('aria-disabled')).toBe('true');
    await user.click(save);
    await waitFor(() => expect(hold.savePlan).toHaveBeenCalledTimes(2));
    expect(hold.savePlan.mock.calls[1]?.[0]).toEqual(hold.savePlan.mock.calls[0]?.[0]);
    expect(hold.savePlan.mock.calls[1]?.[1]).toEqual(hold.savePlan.mock.calls[0]?.[1]);
    await waitFor(() => expect(add().getAttribute('aria-disabled')).not.toBe('true'));
    expect(screen.getByText('Terci')).toBeTruthy();
  });
});
