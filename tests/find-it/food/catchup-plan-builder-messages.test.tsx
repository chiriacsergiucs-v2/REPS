// Tasks 318 to 323: a week that already has a plan says so and offers no generation, and a chosen recipe without a
// portion is refused with its message before anything is shown or saved.
import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { tPlan } from '@reps/i18n/food-plan';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/food.ts';

const hold = vi.hoisted(() => ({ plans: [] as unknown[], savePlan: vi.fn() }));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => {
  const answer = (value: unknown) => async () => ({ ok: true, value });
  return {
    ...(await original<Record<string, unknown>>()),
    foodPlans: {
      listPlans: async () => ({ ok: true, value: [...hold.plans] }),
      listItemEnergy: answer([]),
      savePlan: hold.savePlan,
    },
    foodPersonalFoods: { listPersonalFoods: answer([]) },
    foodRecipes: {
      listSummaries: answer([]),
      listRecipes: answer([
        { id: 'cccccccc-1111-4000-8000-000000000001', name: 'Terci', ingredients: [], batchWeightGrams: '500' },
      ]),
    },
    foodMealSlots: {
      listMealSlots: answer(
        ['Mic dejun', 'Prânz', 'Cină'].map((label, i) => ({
          id: `bbbbbbbb-1111-4000-8000-00000000000${i + 1}`,
          label,
          position: i + 1,
          revision: 1,
        })),
      ),
    },
  };
});

const open = () => renderApp({ route: '/mancare/plan/sloturi', account: CLIENT, now: '2026-12-07T09:00:00Z' });
const submit = () => screen.getByRole('button', { name: tPlan('food.plan.generate.submit') });

beforeEach(() => {
  hold.plans = [];
  hold.savePlan.mockReset();
});

describe('the plan generator messages', () => {
  test('a week that already has a plan says so and the draft button is off', async () => {
    hold.plans = [
      {
        id: 'aaaaaaaa-1111-4000-8000-000000000001',
        weekStart: '2026-12-07',
        status: 'active',
        revision: 1,
        items: [],
      },
    ];
    open();
    expect(await screen.findByText(tPlan('food.plan.generate.exists'))).toBeTruthy();
    expect(submit().getAttribute('aria-disabled')).toBe('true');
  });

  test('a chosen recipe without a portion is refused and nothing is shown or saved', async () => {
    const { user } = open();
    await screen.findByRole('button', { name: tPlan('food.plan.generate.submit') });
    for (const radio of screen.getAllByRole('radio', { name: tPlan('food.plan.generate.easy') }))
      await user.click(radio);
    for (const meal of ['Mic dejun', 'Prânz', 'Cină']) {
      const group = screen.getByRole('group', { name: tPlan('food.plan.generate.recipes', { meal }) });
      await user.click(within(group).getByRole('checkbox', { name: 'Terci' }));
    }
    await user.type(screen.getByRole('textbox', { name: /Energie/ }), '2000');
    await user.type(screen.getByRole('textbox', { name: /Proteine/ }), '150');
    await user.type(screen.getByRole('textbox', { name: /Carbohidrați/ }), '200');
    await user.click(submit());
    expect(
      screen
        .getAllByRole('alert')
        .map((a) => a.textContent)
        .join(''),
    ).toContain(tPlan('food.plan.generate.needPortions'));
    expect(screen.queryByRole('region', { name: tPlan('food.plan.generate.preview') })).toBeNull();
    expect(hold.savePlan).not.toHaveBeenCalled();
  });
});
