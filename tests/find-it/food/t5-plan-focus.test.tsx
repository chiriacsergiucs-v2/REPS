// Focus on SCR-082 (audit batch B010, P5-25): removing a meal takes its row menu with it and activating a draft takes
// its button, so the screen heading takes the focus.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { MealPlan, MealPlanInput } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import { weekStartOf } from '@reps/domain-food/model';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { CLIENT, renderApp } from '../setup.tsx';
import { resetStrength } from '../strength/strength-render.tsx';
import '../modules/food.ts';

const hold = vi.hoisted(() => ({ plan: null as unknown }));
const SLOT = 'bbbbbbbb-1111-4000-8000-000000000001';
const RECIPE = 'cccccccc-1111-4000-8000-000000000001';

vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => {
  const answer = (value: unknown) => async () => ({ ok: true, value });
  return {
    ...(await original<Record<string, unknown>>()),
    foodPlans: {
      listPlans: async () => ({ ok: true, value: [hold.plan] }),
      listItemEnergy: async () => ({ ok: true, value: [] }),
      savePlan: async (input: MealPlanInput) => {
        const plan = hold.plan as MealPlan;
        hold.plan = { ...plan, items: input.items, revision: plan.revision + 1 };
        return ok(hold.plan);
      },
      activatePlan: async () => {
        hold.plan = { ...(hold.plan as MealPlan), status: 'active', revision: 2 };
        return ok(hold.plan);
      },
      unlockItem: vi.fn(),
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
    foodMealSlots: {
      listMealSlots: answer([
        { id: 'bbbbbbbb-1111-4000-8000-000000000001', label: 'Mic dejun', position: 1, revision: 1 },
      ]),
    },
  };
});

afterEach(resetStrength);

const seed = (status: 'draft' | 'active') => {
  hold.plan = {
    id: 'aaaaaaaa-1111-4000-8000-000000000001',
    weekStart: weekStartOf('2026-12-08' as CivilDate),
    status,
    revision: 1,
    items: [1, 2].map((weekday) => ({
      id: `item-${weekday}`,
      weekday,
      slotId: SLOT,
      recipeId: RECIPE,
      foodId: null,
      portionGrams: '250',
      locked: false,
    })),
  };
};
const heading = () => screen.getByRole('heading', { level: 1, name: tPlan('food.plan.title') });

describe('SCR-082 focus', () => {
  test('a removed meal leaves the focus on the heading', async () => {
    seed('active');
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT });
    const menus = () => screen.getAllByRole('button', { name: new RegExp(`^${t('food.entry.menu', { name: '' })}`) });
    await screen.findByRole('button', { name: tPlan('food.plan.save') });
    await user.click(menus()[0] as HTMLElement);
    await user.click(screen.getByRole('menuitem', { name: t('action.delete') }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: t('action.delete') }));
    await waitFor(() => expect(menus()).toHaveLength(1));
    await waitFor(() => expect(document.activeElement).toBe(heading()));
  });

  test('an activated draft leaves the focus on the heading', async () => {
    seed('draft');
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT });
    await user.click(await screen.findByRole('button', { name: tPlan('food.plan.activate') }));
    await waitFor(() => expect(screen.queryByRole('button', { name: tPlan('food.plan.activate') })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(heading()));
  });
});
