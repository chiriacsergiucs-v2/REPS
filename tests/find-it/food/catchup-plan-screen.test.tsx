// Goal all-fix batch 6, what was left of SCR-082 and SCR-086: a saved plan reopens, a blocked plan takes no save, unsaved
// meals are asked about on leaving, and the review says a stale revision, sends nothing offline and follows the date.
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { formatCivilDate, t } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import type { CivilDate } from '@reps/shared/time';
import { err } from '@reps/shared/result';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';

const SLOT = 'bbbbbbbb-1111-4000-8000-000000000001';
const hold = vi.hoisted(() => ({ plans: [] as unknown[], lockItem: vi.fn(), savePlan: vi.fn() }));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => {
  const answer = (value: unknown) => async () => ({ ok: true, value });
  return {
    ...(await original<Record<string, unknown>>()),
    foodPlans: {
      listPlans: async () => ({ ok: true, value: [...hold.plans] }),
      listItemEnergy: answer([]),
      lockItem: hold.lockItem,
      savePlan: hold.savePlan,
    },
    foodPersonalFoods: { listPersonalFoods: answer([]) },
    foodRecipes: {
      listRecipes: answer([
        { id: 'cccccccc-1111-4000-8000-000000000001', name: 'Terci', ingredients: [], batchWeightGrams: '500' },
      ]),
    },
    foodMealSlots: {
      listMealSlots: answer([
        { id: 'bbbbbbbb-1111-4000-8000-000000000001', label: 'Mic dejun', position: 1, revision: 1 },
      ]),
    },
  };
});

const MONDAY = '2026-12-07T09:00:00Z';
const item = (mealSlotId: string | null = SLOT) => ({
  id: 'i1',
  locked: false,
  weekday: 1,
  mealSlotId,
  recipeId: 'cccccccc-1111-4000-8000-000000000001',
  foodId: null,
  portion: '200',
});
const week = (items: unknown[]) => ({
  id: 'aaaaaaaa-1111-4000-8000-000000000001',
  weekStart: '2026-12-07',
  status: 'active',
  revision: 1,
  items,
});
const button = (name: string) => screen.findByRole('button', { name });
// The screens follow the browser's online and offline events, so the flag alone is not enough.
const setOnline = (online: boolean) => {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
  act(() => void window.dispatchEvent(new Event(online ? 'online' : 'offline')));
};

beforeEach(() => {
  hold.plans = [];
  hold.lockItem.mockReset();
  hold.savePlan.mockReset();
});
afterEach(() => setOnline(true));

describe.each(WIDTHS)('SCR-082 at %i px', (width) => {
  const open = () => renderApp({ route: '/mancare/plan', account: CLIENT, now: MONDAY, width });

  test('a stored plan reopens with its meal', async () => {
    hold.plans = [week([item()])];
    open();
    expect(await screen.findByText('Terci')).toBeTruthy();
    expect(screen.getByRole('link', { name: tPlan('food.plan.review') })).toBeTruthy();
  });

  test('a plan with a meal whose slot is gone takes no save and no new meal', async () => {
    hold.plans = [week([item(null)])];
    const { user } = open();
    expect(await screen.findByText(tPlan('food.plan.deletedSlot'))).toBeTruthy();
    for (const name of [tPlan('food.plan.save'), tPlan('food.plan.add')]) {
      const control = screen.getByRole('button', { name });
      expect(control.getAttribute('aria-disabled')).toBe('true');
      await user.click(control);
    }
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(hold.savePlan).not.toHaveBeenCalled();
  });

  test('leaving with an added meal asks; keeping stays, discarding leaves', async () => {
    const { user } = open();
    await user.click(await button(tPlan('food.plan.add')));
    await user.click(screen.getByRole('radio', { name: 'Terci' }));
    await user.click(screen.getByRole('radio', { name: 'Mic dejun' }));
    await user.click(screen.getByRole('checkbox', { name: t('food.weekday.1') }));
    await user.type(screen.getByRole('textbox', { name: new RegExp(t('food.detail.portion')) }), '250');
    await user.click(screen.getAllByRole('button', { name: tPlan('food.plan.add') }).at(-1) as HTMLElement);
    await screen.findByText(tPlan('food.plan.addedUnsaved'));
    await user.click(screen.getByRole('button', { name: t('action.back') }));
    await screen.findByRole('alertdialog', { name: t('food.form.discard.title') });
    await user.click(screen.getByRole('button', { name: t('food.form.keepEditing') }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(window.location.pathname).toMatch(/\/mancare\/plan$/);
    await user.click(screen.getByRole('button', { name: t('action.back') }));
    await user.click(await button(t('food.form.discard')));
    await waitFor(() => expect(window.location.pathname).not.toMatch(/\/mancare\/plan$/));
  });
});

describe.each(WIDTHS)('SCR-086 at %i px', (width) => {
  const open = () => renderApp({ route: '/mancare/plan/revizuire', account: CLIENT, now: MONDAY, width });
  const lockName = `${tPlan('food.plan.lock')}: Mic dejun · Terci`;

  test('a stale revision shows the conflict and the current plan', async () => {
    hold.plans = [week([item()])];
    hold.lockItem.mockResolvedValue(
      err({ kind: 'stale_revision', currentRevision: 2, current: { ...week([]), revision: 2 } }),
    );
    const { user } = open();
    await user.click(await button(lockName));
    expect(await screen.findByText(t('conflict.title'))).toBeTruthy();
    expect(screen.getByText(tPlan('food.plan.dayEmpty'))).toBeTruthy();
  });

  test('offline a lock sends nothing and says so', async () => {
    hold.plans = [week([item()])];
    const { user } = open();
    const lock = await button(lockName);
    setOnline(false);
    await user.click(lock);
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(hold.lockItem).not.toHaveBeenCalled();
  });

  test('a day step shows that day, which has no meal', async () => {
    hold.plans = [week([item()])];
    const { user } = open();
    await button(lockName);
    await user.click(screen.getByRole('button', { name: t('date.nextDay') }));
    expect(await screen.findByText(tPlan('food.plan.dayEmpty'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: lockName })).toBeNull();
    expect(screen.getByText(formatCivilDate('2026-12-08' as CivilDate, 'long'))).toBeTruthy();
  });
});
