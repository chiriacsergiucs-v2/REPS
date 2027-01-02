// SCR-091 (goal all-fix batch 8) at phone and desktop width: the three ways to fill an empty list, ticking and clearing
// a filled one, a retry under the same operation id, offline, and the plan screen's link to the list. Layer A (axe) runs
// after every test.
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { GroceryList } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tGrocery } from '@reps/i18n/food-grocery';
import { err, ok } from '@reps/shared/result';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const hold = vi.hoisted(() => ({
  list: null as unknown,
  reads: 0,
  buildList: vi.fn(),
  checkItem: vi.fn(),
  saveList: vi.fn(),
}));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => {
  const answer = (value: unknown) => async () => ({ ok: true, value });
  return {
    ...(await original<Record<string, unknown>>()),
    foodPlans: {
      listPlans: answer([
        {
          id: 'aaaaaaaa-1111-4000-8000-000000000001',
          weekStart: '2026-12-07',
          status: 'active',
          revision: 1,
          items: [],
        },
      ]),
      listItemEnergy: answer([]),
    },
    foodPersonalFoods: { listPersonalFoods: answer([]) },
    foodRecipes: {
      listSummaries: async () => ({ ok: true, value: [] }),
      listRecipes: answer([{ id: 'cccccccc-1111-4000-8000-000000000001', name: 'Terci', ingredients: [] }]),
    },
    foodMealSlots: {
      listMealSlots: answer([
        { id: 'dddddddd-1111-4000-8000-000000000001', label: 'Mic dejun', position: 1, revision: 1 },
      ]),
    },
    foodGrocery: {
      readList: async () => {
        hold.reads += 1;
        return { ok: true, value: hold.list };
      },
      buildList: hold.buildList,
      checkItem: hold.checkItem,
      saveList: hold.saveList,
    },
  };
});

const list = (items: [string, boolean][], revision = 1) =>
  ({
    revision,
    items: items.map(([label, checked], i) => ({ id: `g${i}`, label, quantity: '1', unit: 'g', checked })),
  }) as unknown as GroceryList;
// The screens follow the browser's online and offline events, so the flag alone is not enough.
const setOnline = (online: boolean) => {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
  act(() => void window.dispatchEvent(new Event(online ? 'online' : 'offline')));
};
const button = (name: string) => screen.findByRole('button', { name });

beforeEach(() => {
  hold.list = null;
  for (const spy of [hold.buildList, hold.checkItem, hold.saveList]) spy.mockReset();
});
afterEach(() => setOnline(true));

describe.each(WIDTHS)('SCR-091 at %i px', (width) => {
  const open = () => renderApp({ route: '/mancare/cumparaturi', account: CLIENT, now: '2026-12-07T09:00:00Z', width });

  test('an empty list offers the plan, the diary and the recipes, and builds from the plan', async () => {
    hold.buildList.mockImplementation(async () => {
      hold.list = list([['Ovăz', false]]);
      return ok(hold.list);
    });
    const { user } = open();
    expect(await button(tGrocery('food.grocery.fromDiary'))).toBeTruthy();
    expect(screen.getByRole('button', { name: tGrocery('food.grocery.fromRecipe') })).toBeTruthy();
    expectHeadingOutline();
    await user.click(screen.getByRole('button', { name: tGrocery('food.grocery.fromPlan') }));
    expect(await screen.findByRole('checkbox', { name: 'Ovăz' })).toBeTruthy();
    expect(hold.buildList.mock.calls[0]?.[0]).toEqual({ planId: 'aaaaaaaa-1111-4000-8000-000000000001' });
  });

  test('a filled list groups what is left and what is bought, and a tick sets the mark', async () => {
    hold.list = list([
      ['Lapte', false],
      ['Ovăz', true],
    ]);
    hold.checkItem.mockImplementation(async () => {
      hold.list = list(
        [
          ['Lapte', true],
          ['Ovăz', true],
        ],
        2,
      );
      return ok(hold.list);
    });
    const { user } = open();
    expect(await screen.findByRole('region', { name: tGrocery('food.grocery.toBuy') })).toBeTruthy();
    expect(screen.getByRole('region', { name: tGrocery('food.grocery.bought') })).toBeTruthy();
    expect(screen.queryByRole('button', { name: tGrocery('food.grocery.fromPlan') })).toBeNull();
    expectHeadingOutline();
    const reads = hold.reads;
    await user.click(screen.getByRole('checkbox', { name: 'Lapte' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: tGrocery('food.grocery.toBuy') })).toBeNull());
    expect(hold.reads).toBe(reads); // the answer is the whole list
    expect(hold.checkItem.mock.calls[0]?.[0]).toEqual({ itemId: 'g0', checked: true });
  });

  test('clearing asks first and names the lines on screen', async () => {
    hold.list = list([
      ['Lapte', false],
      ['Ovăz', true],
    ]);
    hold.saveList.mockImplementation(async () => {
      hold.list = list([], 2);
      return ok(hold.list);
    });
    const { user } = open();
    await user.click(await button(tGrocery('food.grocery.clear')));
    expect(hold.saveList).not.toHaveBeenCalled();
    await user.click(screen.getAllByRole('button', { name: tGrocery('food.grocery.clear') }).at(-1) as HTMLElement);
    expect(await button(tGrocery('food.grocery.fromDiary'))).toBeTruthy();
    expect(hold.saveList.mock.calls[0]?.[0]).toEqual({ removeIds: ['g0', 'g1'] });
  });

  test('an unconfirmed tick is resent as it was, under the same operation id', async () => {
    hold.list = list([['Lapte', false]]);
    hold.checkItem.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    hold.checkItem.mockImplementation(async () => ok(list([['Lapte', true]], 2)));
    const { user } = open();
    await user.click(await screen.findByRole('checkbox', { name: 'Lapte' }));
    await user.click(await button(t('action.retry')));
    await waitFor(() => expect(hold.checkItem).toHaveBeenCalledTimes(2));
    expect(hold.checkItem.mock.calls[1]).toEqual(hold.checkItem.mock.calls[0]);
  });

  test('offline a tick sends nothing and says so', async () => {
    hold.list = list([['Lapte', false]]);
    const { user } = open();
    const box = await screen.findByRole('checkbox', { name: 'Lapte' });
    setOnline(false);
    await user.click(box);
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(hold.checkItem).not.toHaveBeenCalled();
  });

  // Audit fc4 B4 (COR-1): a copied recipe has no ingredient rows, so it is named as left out.
  test('a recipe without ingredient lines is named as not included, not shown as a failure', async () => {
    hold.buildList.mockImplementation(async () => ok(list([])));
    const { user } = open();
    await user.click(await button(tGrocery('food.grocery.fromRecipe')));
    await user.click(screen.getByRole('checkbox', { name: 'Terci' }));
    await user.click(screen.getByRole('button', { name: t('action.continue') }));
    expect(await screen.findByText(tGrocery('food.grocery.notIncluded', { names: 'Terci' }))).toBeTruthy();
    expect(screen.queryByText(t('error.generic'))).toBeNull();
  });

  test('the weekly plan links to the list', async () => {
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, now: '2026-12-07T09:00:00Z', width });
    await user.click(await screen.findByRole('link', { name: tGrocery('food.grocery.title') }));
    expect(await screen.findByRole('heading', { level: 1, name: tGrocery('food.grocery.title') })).toBeTruthy();
  });
});
