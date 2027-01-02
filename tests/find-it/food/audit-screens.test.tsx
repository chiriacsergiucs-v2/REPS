// Behaviour of the food screens from the 2026-12-24 audit (goals/audit-2026-12-24.md): focus, announcements, Back and
// unsaved input on the catalog search, comparison, weekly plan, plan review and grocery list.
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { GroceryList, MealPlan } from '@reps/domain-food';
import { weekStartOf } from '@reps/domain-food/model';
import { t } from '@reps/i18n';
import { tGrocery } from '@reps/i18n/food-grocery';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { tPlan } from '@reps/i18n/food-plan';
import type { CivilDate } from '@reps/shared/time';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/food.ts';

const SLOT = 'bbbbbbbb-1111-4000-8000-000000000001';
const hold = vi.hoisted(() => ({
  plans: [] as unknown[],
  list: null as unknown,
  savePlan: vi.fn(),
  activatePlan: vi.fn(),
  candidates: [{ id: 'r2', name: 'Orez' }] as unknown[],
  lockItem: vi.fn(),
  swapItem: vi.fn(),
  saveList: vi.fn(),
  buildList: vi.fn(),
  energies: [] as unknown[],
}));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => {
  const slot = { id: 'bbbbbbbb-1111-4000-8000-000000000001', label: 'Mic dejun', position: 1, revision: 1 };
  const answer = (value: unknown) => async () => ({ ok: true, value });
  const recipe = (id: string, name: string) => ({ id, name, ingredients: [], batchWeightGrams: '500' });
  return {
    ...(await original<Record<string, unknown>>()),
    catalogReads: {
      searchCatalog: answer([{ id: 'p1', name: 'Iaurt', source: 'curated', energyKcalPer100g: null }]),
    },
    foodPlans: {
      listPlans: async () => ({ ok: true, value: [...hold.plans] }),
      listItemEnergy: async () => ({ ok: true, value: [...hold.energies] }),
      savePlan: hold.savePlan,
      activatePlan: hold.activatePlan,
      lockItem: hold.lockItem,
      swapItem: hold.swapItem,
      listSwapCandidates: async () => ({ ok: true, value: hold.candidates }),
    },
    foodPersonalFoods: { listPersonalFoods: answer([]) },
    foodRecipes: {
      listSummaries: async () => ({ ok: true, value: [] }),
      listRecipes: answer([recipe('r1', 'Terci'), recipe('r2', 'Orez')]),
    },
    foodMealSlots: { listMealSlots: answer([slot]) },
    foodGrocery: {
      readList: async () => ({ ok: true, value: hold.list }),
      saveList: hold.saveList,
      buildList: hold.buildList,
    },
  };
});

const MONDAY = '2026-12-07T09:00:00Z';
const week = (items: unknown[], revision = 1) =>
  ({
    id: 'aaaaaaaa-1111-4000-8000-000000000001',
    weekStart: weekStartOf('2026-12-07' as CivilDate),
    status: 'draft',
    revision,
    items,
  }) as unknown as MealPlan;
const item = (recipeId = 'r1') => ({
  id: 'i1',
  locked: false,
  weekday: 1,
  mealSlotId: SLOT,
  recipeId,
  foodId: null,
  portion: '200',
});
const groceries = (labels: string[], revision = 1) =>
  ({
    revision,
    items: labels.map((label, i) => ({ id: `g${i}`, label, quantity: '1', unit: 'g', checked: false })),
  }) as unknown as GroceryList;

const heading = () => screen.getByRole('heading', { level: 1 });
const button = (name: string) => screen.findByRole('button', { name });
const last = (name: string) => screen.getAllByRole('button', { name }).at(-1) as HTMLElement;
const discard = () => screen.queryByRole('alertdialog', { name: t('food.form.discard.title') });

beforeEach(() => {
  hold.plans = [];
  hold.list = null;
  hold.energies = [];
  hold.candidates = [{ id: 'r2', name: 'Orez' }];
  for (const spy of [hold.savePlan, hold.activatePlan, hold.lockItem, hold.swapItem, hold.saveList, hold.buildList])
    spy.mockReset();
});

describe('SCR-116 catalog search', () => {
  test('S1 a refused query moves the focus to its field, each time', async () => {
    const { user } = renderApp({ route: '/mancare/cauta', account: CLIENT });
    const field = await screen.findByRole('textbox', { name: t('food.catalog.search.label') });
    for (let i = 0; i < 2; i++) {
      await user.type(field, i === 0 ? 'a' : '{Backspace}b');
      await user.click(await button(t('food.catalog.search.submit')));
      await waitFor(() => expect(document.activeElement).toBe(field));
    }
  });

  test('S13 the arrival of results is announced', async () => {
    const { user } = renderApp({ route: '/mancare/cauta', account: CLIENT });
    await user.type(await screen.findByRole('textbox', { name: t('food.catalog.search.label') }), 'iaurt{Enter}');
    await waitFor(() =>
      expect(screen.getAllByRole('status').map((s) => s.textContent)).toContain(t('food.catalog.search.results')),
    );
  });
});

describe('SCR-074 compare', () => {
  test('S23 the system Back closes the picker and stays on the comparison', async () => {
    const { user } = renderApp({ route: '/mancare/compara', account: CLIENT });
    await user.click(await button(tFoodMarks('food.compare.chooseFirst')));
    window.history.back();
    await waitFor(() => expect(screen.queryByRole('search')).toBeNull());
    expect(window.location.pathname).toMatch(/\/mancare\/compara$/);
    expect(await button(tFoodMarks('food.compare.chooseFirst'))).toBeTruthy();
  });
});

describe('SCR-082 weekly plan', () => {
  const fill = async (user: ReturnType<typeof renderApp>['user']) => {
    await user.click(await button(tPlan('food.plan.add')));
    await user.click(screen.getByRole('radio', { name: 'Terci' }));
    await user.click(screen.getByRole('radio', { name: 'Mic dejun' }));
    await user.click(screen.getByRole('checkbox', { name: t('food.weekday.1') }));
    await user.type(screen.getByRole('textbox', { name: new RegExp(t('food.detail.portion')) }), '250');
  };
  const unloadPrevented = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }));

  test('S16 S2 an added meal is announced and a reload is asked about', async () => {
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, now: MONDAY });
    await button(tPlan('food.plan.add'));
    expect(unloadPrevented()).toBe(false);
    await fill(user);
    // The half-filled dialog is unsaved input too (audit P5-23).
    expect(unloadPrevented()).toBe(true);
    await user.click(last(tPlan('food.plan.add')));
    expect(await screen.findByText(tPlan('food.plan.addedUnsaved'))).toBeTruthy();
    expect(unloadPrevented()).toBe(true);
  });

  test('N46 closing a half-filled add dialog asks first, also on the system Back twice', async () => {
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, now: MONDAY });
    await fill(user);
    for (let i = 0; i < 2; i++) {
      window.history.back();
      await waitFor(() => expect(discard()).toBeTruthy());
      await user.click(await button(t('food.form.keepEditing')));
      expect(screen.getByRole('radio', { name: 'Terci' })).toHaveProperty('checked', true);
    }
    await user.click(await button(t('action.close')));
    await user.click(await button(t('food.form.discard')));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(window.location.pathname).toMatch(/\/mancare\/plan$/);
  });

  test('N46 Escape and the system Back close the discard question and keep the form', async () => {
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, now: MONDAY });
    await fill(user);
    await user.click(await button(t('action.close')));
    await waitFor(() => expect(discard()).toBeTruthy());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(discard()).toBeNull());
    window.history.back();
    await waitFor(() => expect(discard()).toBeTruthy());
    window.history.back();
    await waitFor(() => expect(discard()).toBeNull());
    expect(screen.getByRole('radio', { name: 'Terci' })).toHaveProperty('checked', true);
  });

  test('N35 meals added on Sunday are saved to that week after midnight', async () => {
    let now = '2026-12-13T21:59:00Z';
    hold.savePlan.mockResolvedValue({ ok: false, error: { kind: 'unconfirmed' } });
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, clock: () => now });
    await fill(user);
    await user.click(last(tPlan('food.plan.add')));
    now = '2026-12-14T08:00:00Z';
    await user.click(await button(tPlan('food.plan.save')));
    await waitFor(() => expect(hold.savePlan).toHaveBeenCalled());
    expect(hold.savePlan.mock.calls[0]?.[0].weekStart).toBe('2026-12-07');
  });
});

describe('SCR-082 save, activate and blocked plan', () => {
  test('S15 a confirmed save says so', async () => {
    hold.savePlan.mockImplementation(async () => ({ ok: true, value: week([item()]) }));
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, now: MONDAY });
    await user.click(await button(tPlan('food.plan.add')));
    await user.click(screen.getByRole('radio', { name: 'Terci' }));
    await user.click(screen.getByRole('radio', { name: 'Mic dejun' }));
    await user.click(screen.getByRole('checkbox', { name: t('food.weekday.1') }));
    await user.type(screen.getByRole('textbox', { name: new RegExp(t('food.detail.portion')) }), '250');
    await user.click(last(tPlan('food.plan.add')));
    await user.click(await button(tPlan('food.plan.save')));
    expect(await screen.findByText(tPlan('food.plan.saved'))).toBeTruthy();
  });

  test('S22 the weekday boxes are one group that carries the missing-day error', async () => {
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, now: MONDAY });
    await user.click(await button(tPlan('food.plan.add')));
    await user.click(last(tPlan('food.plan.add')));
    const group = screen.getByRole('group', { name: tPlan('food.plan.days'), description: t('food.routine.needDay') });
    expect(group.getAttribute('aria-invalid')).toBe('true');
  });

  test('S21 a draft is activated at the revision seen', async () => {
    hold.plans = [week([item()], 3)];
    hold.activatePlan.mockImplementation(async () => {
      const active = { ...week([item()], 4), status: 'active' };
      hold.plans = [active];
      return { ok: true, value: active };
    });
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, now: MONDAY });
    await user.click(await button(tPlan('food.plan.activate')));
    await waitFor(() => expect(screen.queryByText(tPlan('food.plan.draft'))).toBeNull());
    expect(screen.queryByRole('button', { name: tPlan('food.plan.activate') })).toBeNull();
    expect(document.activeElement).toBe(heading());
    expect(hold.activatePlan.mock.calls[0]?.[0]).toEqual({
      planId: 'aaaaaaaa-1111-4000-8000-000000000001',
      baseRevision: 3,
    });
  });

  test('S20 a meal without a slot is explained, and locking it in review unblocks', async () => {
    const lost = { ...item(), mealSlotId: null };
    hold.plans = [week([lost])];
    hold.lockItem.mockImplementation(async () => {
      const locked = week([{ ...lost, locked: true }], 2);
      hold.plans = [locked];
      return { ok: true, value: locked };
    });
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, now: MONDAY });
    expect(await screen.findByText(tPlan('food.plan.deletedSlot'))).toBeTruthy();
    await user.click(screen.getByRole('link', { name: tPlan('food.plan.review') }));
    await user.click(await screen.findByRole('button', { name: new RegExp(`^${tPlan('food.plan.lock')}:`) }));
    await screen.findByText(tPlan('food.plan.locked'));
    await user.click(screen.getByRole('button', { name: t('action.back') }));
    const add = await button(tPlan('food.plan.add'));
    expect(add.getAttribute('aria-disabled')).not.toBe('true');
    expect(screen.queryByText(tPlan('food.plan.deletedSlot'))).toBeNull();
  });
});

describe('SCR-086 plan review', () => {
  test('N14 after a lock the focus is on the unlock button, which names the meal', async () => {
    hold.plans = [week([item()])];
    hold.lockItem.mockResolvedValue({ ok: true, value: week([{ ...item(), locked: true }], 2) });
    const { user } = renderApp({ route: '/mancare/plan/revizuire', account: CLIENT, now: MONDAY });
    await user.click(await button(`${tPlan('food.plan.lock')}: Mic dejun · Terci`));
    const unlock = await button(`${tPlan('food.plan.unlock')}: Mic dejun · Terci`);
    await waitFor(() => expect(document.activeElement).toBe(unlock));
  });

  test('S18 a swap announces the new meal', async () => {
    hold.plans = [week([item()])];
    hold.swapItem.mockResolvedValue({ ok: true, value: week([item('r2')], 2) });
    const { user } = renderApp({ route: '/mancare/plan/revizuire', account: CLIENT, now: MONDAY });
    await user.click(await button(`${tPlan('food.plan.swap')}: Mic dejun · Terci`));
    await user.click(await button('Orez'));
    await waitFor(() => expect(screen.getAllByRole('status').map((s) => s.textContent)).toContain('Mic dejun · Orez'));
  });
});

describe('SCR-086 swap with nothing to offer', () => {
  test('S19 an empty candidate list is said', async () => {
    hold.plans = [week([item()])];
    hold.candidates = [];
    const { user } = renderApp({ route: '/mancare/plan/revizuire', account: CLIENT, now: MONDAY });
    await user.click(await button(`${tPlan('food.plan.swap')}: Mic dejun · Terci`));
    expect(await screen.findByText(tPlan('food.plan.noSwap'))).toBeTruthy();
    // Closed here, so its history step does not land in the next test.
    await user.click(await button(t('action.close')));
    await waitFor(() => expect(window.history.state?.repsDialog).toBeFalsy());
  });
});

describe('SCR-091 grocery list', () => {
  test('S3 a build from the diary leaves the focus on the heading', async () => {
    hold.buildList.mockImplementation(async () => {
      hold.list = groceries(['Ovăz']);
      return { ok: true, value: hold.list };
    });
    const { user } = renderApp({ route: '/mancare/cumparaturi', account: CLIENT, now: MONDAY });
    await user.click(await button(tGrocery('food.grocery.fromDiary')));
    await user.click(await button(t('action.continue')));
    await screen.findByRole('checkbox', { name: 'Ovăz' });
    await waitFor(() => expect(document.activeElement).toBe(heading()));
  });

  test('S17 an item added by hand is announced', async () => {
    hold.saveList.mockImplementation(async () => {
      hold.list = groceries(['Lapte']);
      return { ok: true, value: hold.list };
    });
    const { user } = renderApp({ route: '/mancare/cumparaturi', account: CLIENT, now: MONDAY });
    await user.click(await button(tGrocery('food.grocery.add')));
    await user.type(screen.getByRole('textbox', { name: t('food.personal.name') }), 'Lapte');
    await user.type(screen.getByRole('textbox', { name: t('food.targets.amount') }), '1');
    await user.click(screen.getByRole('radio', { name: t('food.measure.g') }));
    await user.click(last(tGrocery('food.grocery.add')));
    expect(await screen.findByText(tPlan('food.plan.added', { item: 'Lapte' }))).toBeTruthy();
  });

  test('N1 the message of one action is gone when a dialog opens', async () => {
    const { user } = renderApp({ route: '/mancare/cumparaturi', account: CLIENT, now: MONDAY });
    await user.click(await button(tGrocery('food.grocery.fromPlan')));
    expect(await screen.findByText(tPlan('food.plan.dayEmpty'))).toBeTruthy();
    await user.click(await button(tGrocery('food.grocery.add')));
    expect(screen.queryByText(tPlan('food.plan.dayEmpty'))).toBeNull();
    // Closed here, so its history step does not land in the next test.
    await user.click(await button(t('action.close')));
    await waitFor(() => expect(window.history.state?.repsDialog).toBeFalsy());
  });
});

describe('SCR-086 planned energy (ADR-052)', () => {
  test('the energy shown is the view’s, and none is shown where it has none', async () => {
    hold.plans = [week([item(), { ...item('r2'), id: 'i2' }])];
    hold.energies = [
      { itemId: 'i1', energyValue: '420.4', energyUnit: 'kcal' },
      { itemId: 'i2', energyValue: null, energyUnit: null },
    ];
    renderApp({ route: '/mancare/plan/revizuire', account: CLIENT, now: MONDAY });
    expect(await screen.findByText(`200 ${t('food.measure.g')} · 420 ${t('food.unit.kcal')}`)).toBeTruthy();
    expect(screen.getByText(`200 ${t('food.measure.g')}`)).toBeTruthy();
  });
});

describe('SCR-082 removing a planned meal', () => {
  const two = () => week([item(), { ...item('r2'), id: 'i2', weekday: 2 }]);
  const menu = (name: string) => button(t('food.entry.menu', { name: `${name}, ${t('food.weekday.1')}` }));
  const remove = async (user: ReturnType<typeof renderApp>['user']) => {
    await user.click(await menu('Terci'));
    await user.click(screen.getByRole('menuitem', { name: t('action.delete') }));
    await user.click(await button(t('action.delete')));
  };

  test('S32 after a question the other meals are saved without it', async () => {
    hold.plans = [two()];
    hold.savePlan.mockResolvedValue({ ok: false, error: { kind: 'unconfirmed' } });
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, now: MONDAY });
    await remove(user);
    await waitFor(() => expect(hold.savePlan).toHaveBeenCalledTimes(1));
    expect(hold.savePlan.mock.calls[0]?.[0]).toMatchObject({
      planId: 'aaaaaaaa-1111-4000-8000-000000000001',
      baseRevision: 1,
      items: [{ recipeId: 'r2', weekday: 2 }],
    });
    // Unconfirmed: the same save goes again from "Salvează planul".
    await user.click(await button(tPlan('food.plan.save')));
    await waitFor(() => expect(hold.savePlan).toHaveBeenCalledTimes(2));
    expect(hold.savePlan.mock.calls[1]).toEqual(hold.savePlan.mock.calls[0]);
  });

  test('S32 a re-read while the question is open does not bring the meal back', async () => {
    hold.plans = [two()];
    hold.savePlan.mockResolvedValue({ ok: false, error: { kind: 'unconfirmed' } });
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, now: MONDAY });
    await user.click(await menu('Terci'));
    await user.click(screen.getByRole('menuitem', { name: t('action.delete') }));
    // The same plan as new objects; the third meal shows that the read landed.
    hold.plans = [week([item(), { ...item('r2'), id: 'i2', weekday: 2 }, { ...item('r2'), id: 'i3', weekday: 3 }])];
    fireEvent.focus(window);
    await waitFor(() => expect(screen.getAllByText('Orez')).toHaveLength(2));
    await user.click(await button(t('action.delete')));
    await waitFor(() => expect(hold.savePlan).toHaveBeenCalledTimes(1));
    expect(hold.savePlan.mock.calls[0]?.[0].items).toMatchObject([{ recipeId: 'r2', weekday: 2 }]);
    expect(hold.savePlan.mock.calls[0]?.[0].items).toHaveLength(1);
  });

  test('S32 the only stored meal can be removed, with an empty list', async () => {
    hold.plans = [week([item()])];
    hold.savePlan.mockResolvedValue({ ok: false, error: { kind: 'unconfirmed' } });
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, now: MONDAY });
    await remove(user);
    await waitFor(() => expect(hold.savePlan).toHaveBeenCalledTimes(1));
    expect(hold.savePlan.mock.calls[0]?.[0]).toMatchObject({ baseRevision: 1, items: [] });
  });

  test('S32 a locked meal has no remove control', async () => {
    hold.plans = [week([{ ...item(), locked: true }])];
    renderApp({ route: '/mancare/plan', account: CLIENT, now: MONDAY });
    expect(await screen.findByText('Terci')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Opțiuni pentru Terci/ })).toBeNull();
  });
});

describe('SCR-091 removing one line', () => {
  test('S33 after a question only that line is named', async () => {
    hold.list = groceries(['Lapte', 'Ovăz']);
    hold.saveList.mockImplementation(async () => {
      hold.list = groceries(['Ovăz'], 2);
      return { ok: true, value: hold.list };
    });
    const { user } = renderApp({ route: '/mancare/cumparaturi', account: CLIENT, now: MONDAY });
    await user.click(await button(t('food.entry.menu', { name: 'Lapte' })));
    await user.click(screen.getByRole('menuitem', { name: t('action.delete') }));
    expect(hold.saveList).not.toHaveBeenCalled();
    await user.click(await button(t('action.delete')));
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Lapte' })).toBeNull());
    expect(hold.saveList.mock.calls[0]?.[0]).toEqual({ removeIds: ['g0'] });
  });
});

describe('at most 100 rows (audit N52)', () => {
  const tooMany = (field: string) => ({ ok: false, error: { kind: 'invalid', field, code: 'too_many' } });

  test('a refused plan save says how many rows fit', async () => {
    hold.plans = [week([item(), { ...item('r2'), id: 'i2', weekday: 2 }])];
    hold.savePlan.mockResolvedValue(tooMany('items'));
    const { user } = renderApp({ route: '/mancare/plan', account: CLIENT, now: MONDAY });
    await user.click(await button(t('food.entry.menu', { name: `Terci, ${t('food.weekday.1')}` })));
    await user.click(screen.getByRole('menuitem', { name: t('action.delete') }));
    await user.click(await button(t('action.delete')));
    expect(await screen.findByText(t('food.limit.rows'))).toBeTruthy();
  });

  test('a refused build says so and names a shorter period', async () => {
    hold.buildList.mockResolvedValue(tooMany('items'));
    const { user } = renderApp({ route: '/mancare/cumparaturi', account: CLIENT, now: MONDAY });
    await user.click(await button(tGrocery('food.grocery.fromDiary')));
    await user.click(await button(t('action.continue')));
    expect((await screen.findAllByText(t('food.limit.period'))).length).toBeGreaterThan(0);
    await user.click(await button(t('action.close')));
    await waitFor(() => expect(window.history.state?.repsDialog).toBeFalsy());
  });

  test('a refused added line says how many rows fit', async () => {
    hold.saveList.mockResolvedValue(tooMany('add'));
    const { user } = renderApp({ route: '/mancare/cumparaturi', account: CLIENT, now: MONDAY });
    await user.click(await button(tGrocery('food.grocery.add')));
    await user.type(screen.getByRole('textbox', { name: t('food.personal.name') }), 'Lapte');
    await user.type(screen.getByRole('textbox', { name: t('food.targets.amount') }), '1');
    await user.click(screen.getByRole('radio', { name: t('food.measure.g') }));
    await user.click(last(tGrocery('food.grocery.add')));
    expect((await screen.findAllByText(t('food.limit.rows'))).length).toBeGreaterThan(0);
  });
});
