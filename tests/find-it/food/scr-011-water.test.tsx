// SCR-011 water section (F-091; screens.md; ui-tests.md §3): UIAC-SCR011-07 and UIAC-SCR011-08 at 390 and 1280 px with
// the in-memory food `data/` fake, T-256 (quick add and total after a confirmed save) and T-257 (delete with Undo, the
// typed error for an invalid amount). Water is owner-only and has no goal or advice text (D-477).
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import type { Uuid } from '../../../apps/web/src/shared/ids.ts';
import type { CivilDate, IanaZone, Instant } from '../../../apps/web/src/shared/time.ts';
import { fakeFood, OWNER } from '../fakes/food.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';

const ROUTE = '/mancare/2026-12-08';
const ml = (n: number) => new Intl.NumberFormat('ro-RO').format(n);

afterEach(() => {
  vi.restoreAllMocks();
});

const seedWater = (food: ReturnType<typeof fakeFood>, id: string, amountMl: number) =>
  food.water.set(id, {
    id: id as Uuid,
    clientId: OWNER,
    journalDate: '2026-12-08' as CivilDate,
    amountMl,
    entryZone: 'Europe/Bucharest' as IanaZone,
    deletedAt: null as Instant | null,
    revision: 1,
  });

describe.each(WIDTHS)('SCR-011 water at %i px', (width) => {
  test('UIAC-SCR011-07 T-256 "Adaugă 250 ml" saves after the confirmation and the total reads "Apă: 250 ml"', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    expect(await screen.findByText(t('food.water.empty'))).toBeTruthy();
    expect(screen.queryByText(/Apă: /)).toBeNull();
    await user.click(screen.getByRole('button', { name: t('food.water.quick', { ml: '250' }) }));
    expect(await screen.findByText(t('food.water.total', { ml: ml(250) }))).toBeTruthy();
    const saves = food.calls.filter((c) => c.name === 'saveWaterEntry');
    expect(saves).toHaveLength(1);
    expect(saves[0]?.payload).toMatchObject({ journalDate: '2026-12-08', amountMl: 250 });
    await user.click(screen.getByRole('button', { name: t('food.water.quick', { ml: '500' }) }));
    expect(await screen.findByText(t('food.water.total', { ml: ml(750) }))).toBeTruthy();
    expectHeadingOutline();
  });

  test('T-256 a typed whole amount is saved and the field is cleared', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await screen.findByText(t('food.water.empty'));
    await user.type(screen.getByLabelText(t('food.water.amount')), '1500');
    await user.click(screen.getByRole('button', { name: t('food.water.add') }));
    expect(await screen.findByText(t('food.water.total', { ml: ml(1500) }))).toBeTruthy();
    expect((screen.getByLabelText(t('food.water.amount')) as HTMLInputElement).value).toBe('');
  });

  test('UIAC-SCR011-07 T-257 deleting the only entry shows "Nicio apă înregistrată" and Undo; Undo brings it back', async () => {
    const food = fakeFood();
    seedWater(food, '11111111-1111-4111-8111-111111111111', 250);
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await screen.findByText(t('food.water.total', { ml: ml(250) }));
    await user.click(screen.getByRole('button', { name: t('food.water.menu', { ml: ml(250) }) }));
    await user.click(screen.getByRole('menuitem', { name: t('action.delete') }));
    expect(await screen.findByText(t('food.water.empty'))).toBeTruthy();
    expect(screen.getByText(t('food.water.deleted'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('action.undoDelete') }));
    expect(await screen.findByText(t('food.water.total', { ml: ml(250) }))).toBeTruthy();
  });

  test('T-257 AC-F091-02 250 and 500 ml: deleting the 250 ml entry leaves a total of 500 ml', async () => {
    const food = fakeFood();
    seedWater(food, '11111111-1111-4111-8111-111111111111', 250);
    seedWater(food, '22222222-2222-4222-8222-222222222222', 500);
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await screen.findByText(t('food.water.total', { ml: ml(750) }));
    await user.click(screen.getByRole('button', { name: t('food.water.menu', { ml: ml(250) }) }));
    await user.click(screen.getByRole('menuitem', { name: t('action.delete') }));
    expect(await screen.findByText(t('food.water.total', { ml: ml(500) }))).toBeTruthy();
  });

  test.each(['0', '2,5', '-3', 'abc'])(
    'UIAC-SCR011-08 T-257 "%s" shows the typed error and nothing is sent',
    async (typed) => {
      const food = fakeFood();
      const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
      await screen.findByText(t('food.water.empty'));
      await user.type(screen.getByLabelText(t('food.water.amount')), typed);
      await user.click(screen.getByRole('button', { name: t('food.water.add') }));
      expect((await screen.findByRole('alert')).textContent).toBe(t('food.water.invalid'));
      expect(food.calls.filter((c) => c.name === 'saveWaterEntry')).toHaveLength(0);
      expect(food.water.size).toBe(0);
    },
  );

  test('G-027 a lost answer: pressing "Adaugă 250 ml" again resends the same operation id and stores one entry', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await screen.findByText(t('food.water.empty'));
    food.dropAcks = 1;
    await user.click(screen.getByRole('button', { name: t('food.water.quick', { ml: '250' }) }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('food.form.unconfirmed'));
    await user.click(screen.getByRole('button', { name: t('food.water.quick', { ml: '250' }) }));
    expect(await screen.findByText(t('food.water.total', { ml: ml(250) }))).toBeTruthy();
    const saves = food.calls.filter((c) => c.name === 'saveWaterEntry');
    expect(saves).toHaveLength(2);
    expect(new Set(saves.map((c) => c.operationId)).size).toBe(1);
    expect(food.water.size).toBe(1);
  });

  test('offline: a quick add shows the offline message and sends nothing', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await screen.findByText(t('food.water.empty'));
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    food.offline = true;
    window.dispatchEvent(new Event('offline'));
    await screen.findByText(t('banner.offline'));
    await user.click(screen.getByRole('button', { name: t('food.water.quick', { ml: '250' }) }));
    await waitFor(() =>
      expect(screen.getAllByRole('alert').some((a) => a.textContent === t('error.offlineWrite'))).toBe(true),
    );
    expect(food.calls.filter((c) => c.name === 'saveWaterEntry')).toHaveLength(0);
  });
});
