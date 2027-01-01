// Task 323 (C-FO-85): the planned meals of a day reach the diary only after the confirm dialog, under one operation id.
import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import { err, ok } from '@reps/shared/result';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/food.ts';

const hold = vi.hoisted(() => ({ addDay: vi.fn(), energy: vi.fn() }));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => {
  const answer = (value: unknown) => async () => ({ ok: true, value });
  const slot = 'bbbbbbbb-1111-4000-8000-000000000001';
  return {
    ...(await original<Record<string, unknown>>()),
    foodPlans: {
      listPlans: answer([
        {
          id: 'aaaaaaaa-1111-4000-8000-000000000001',
          weekStart: '2026-12-07',
          status: 'active',
          revision: 1,
          plannedSlots: null,
          items: [
            {
              id: 'item-1',
              locked: false,
              weekday: 2,
              mealSlotId: slot,
              recipeId: 'cccccccc-1111-4000-8000-000000000001',
              foodId: null,
              portion: '200',
            },
          ],
        },
      ]),
      listItemEnergy: hold.energy,
    },
    foodPlanDiary: { addDay: hold.addDay },
    foodPersonalFoods: { listPersonalFoods: answer([]) },
    foodRecipes: {
      listRecipes: answer([
        { id: 'cccccccc-1111-4000-8000-000000000001', name: 'Terci', ingredients: [], batchWeightGrams: '500' },
      ]),
    },
    foodMealSlots: { listMealSlots: answer([{ id: slot, label: 'Mic dejun', position: 1, revision: 1 }]) },
  };
});

const open = () => renderApp({ route: '/mancare/plan/revizuire', account: CLIENT });
const add = () => screen.findByRole('button', { name: tPlan('food.plan.diary.add') });
const confirm = () =>
  within(screen.getByRole('alertdialog')).getByRole('button', { name: tPlan('food.plan.diary.confirmAction') });

beforeEach(() => {
  hold.addDay.mockReset().mockResolvedValue(ok({ entries: [] }));
  hold.energy.mockReset().mockResolvedValue(ok([]));
});

describe('audit A3-2 the energy of the plan', () => {
  test('a failed read is said with a retry that reads again and clears it', async () => {
    hold.energy.mockResolvedValueOnce(err({ kind: 'invalid' }));
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull());
    expect(hold.energy).toHaveBeenCalledTimes(2);
  });
});

describe('Task 323 add a planned day to the diary', () => {
  test('nothing is written before the confirmation, and cancel writes nothing', async () => {
    const { user } = open();
    await user.click(await add());
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect(hold.addDay).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t('action.cancel') }));
    expect(hold.addDay).not.toHaveBeenCalled();
  });

  test('confirming writes the shown weekday of the plan and says so', async () => {
    const { user } = open();
    await user.click(await add());
    await user.click(confirm());
    await screen.findByText(tPlan('food.plan.diary.done'));
    expect(hold.addDay).toHaveBeenCalledTimes(1);
    expect(hold.addDay.mock.calls[0]?.[0]).toMatchObject({
      planId: 'aaaaaaaa-1111-4000-8000-000000000001',
      weekday: 2,
      entryZone: expect.any(String),
    });
  });

  // Audit fc4 B5 (UI-2): a message is about the day it was made on.
  test('changing the day clears the message of the earlier day', async () => {
    const { user } = open();
    await user.click(await add());
    await user.click(confirm());
    await screen.findByText(tPlan('food.plan.diary.done'));
    await user.click(screen.getByRole('button', { name: t('date.nextDay') }));
    expect(screen.queryByText(tPlan('food.plan.diary.done'))).toBeNull();
  });

  test('a retry after an unconfirmed answer reuses the operation id', async () => {
    hold.addDay.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    const { user } = open();
    await user.click(await add());
    await user.click(confirm());
    await waitFor(() => expect(hold.addDay).toHaveBeenCalledTimes(1));
    await user.click(await add());
    await user.click(confirm());
    await screen.findByText(tPlan('food.plan.diary.done'));
    expect(hold.addDay.mock.calls[1]?.[1]).toEqual(hold.addDay.mock.calls[0]?.[1]);
  });

  test('a meal without values is named and nothing is reported as added', async () => {
    hold.addDay.mockResolvedValue(err({ kind: 'invalid', field: 'items', code: 'no_values', line: 1 }));
    const { user } = open();
    await user.click(await add());
    await user.click(confirm());
    await screen.findByText(tPlan('food.plan.diary.noValues', { line: '1' }));
    expect(screen.queryByText(tPlan('food.plan.diary.done'))).toBeNull();
  });
});
