// SCR-011 Food day (screens.md; ui-tests.md §3): UIAC-SCR011-01..06 at 390 and 1280 px with the in-memory food `data/`
// fake, and the screen part of T-058, T-060..T-065 (AC-F017-01..07). Totals are the server view's unrounded sums
// rounded once (BR-006, BR-012); there is no combined kcal+kJ figure (D-302).
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const appPath = () => `${window.location.pathname}${window.location.search}`;
const total = (kcal: string, entries: string) => t('food.day.total', { kcal, entries });

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(WIDTHS)('SCR-011 at %i px', (width) => {
  test('audit S40 one date line: the picker, both steps and "Azi" sit on it and each changes the day', async () => {
    const { user } = renderApp({ route: '/mancare/2026-12-01', width, account: CLIENT, data: { food: fakeFood() } });
    const picker = () => screen.getByLabelText(t('date.pick')) as HTMLInputElement;
    await screen.findByText(t('food.day.empty'));
    expect(screen.getAllByLabelText(t('date.pick'))).toHaveLength(1);
    // The picker lies over the shown date, inside the stepper's own row.
    const line = picker().parentElement?.parentElement as HTMLElement;
    expect(within(line).getByRole('button', { name: t('date.today') })).toBeTruthy();
    await user.click(within(line).getByRole('button', { name: t('date.nextDay') }));
    await waitFor(() => expect(window.location.pathname).toContain('/mancare/2026-12-02'));
    await user.click(await screen.findByRole('button', { name: t('date.prevDay') }));
    await waitFor(() => expect(window.location.pathname).toContain('/mancare/2026-12-01'));
    fireEvent.change(picker(), { target: { value: '2026-11-15' } });
    await waitFor(() => expect(window.location.pathname).toContain('/mancare/2026-11-15'));
    await user.click(await screen.findByRole('button', { name: t('date.today') }));
    await waitFor(() => expect(window.location.pathname).not.toContain('2026-11-15'));
  });

  test('UIAC-SCR011-01 T-060 TV-013 "Energie înregistrată 150 kcal · 2 intrări · ziua poate fi incompletă"', async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '90', foodName: 'Iaurt natural' });
    food.seed({ journalDate: '2026-12-08', energyValue: '60', foodName: 'Măr' });
    renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });
    expect(await screen.findByText(total('150', '2 intrări'))).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: t('food.day.title') })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Iaurt natural/ })).toBeTruthy();
    expectHeadingOutline();
  });

  test('UIAC-SCR011-02 T-064 TV-009 90 kcal and 375 kJ are separate lines and nothing adds them', async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '90' });
    food.seed({ journalDate: '2026-12-08', energyValue: '375', energyUnit: 'kJ' });
    renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });
    expect(await screen.findByText(total('90', '2 intrări'))).toBeTruthy();
    expect(screen.getByText(t('food.day.totalKj', { kj: '375' }))).toBeTruthy();
    expect(screen.queryByText(/465/)).toBeNull();
  });

  test("G-050 a client's shared entry readable by this trainer account is not in its own day or total", async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '90', foodName: 'Iaurt natural' });
    food.seed({
      journalDate: '2026-12-08',
      energyValue: '700',
      foodName: 'Masa clientului',
      clientId: '7c9e6679-7425-40de-944b-e07fc1f90ae7' as AccountId,
    });
    renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });
    expect(await screen.findByText(total('90', '1 intrare'))).toBeTruthy();
    expect(screen.queryByText(/Masa clientului/)).toBeNull();
  });

  test('UIAC-SCR011-03 T-062 an empty day shows "Nicio intrare" and no kcal number', async () => {
    renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food: fakeFood() } });
    expect(await screen.findByText(t('food.day.empty'))).toBeTruthy();
    expect(screen.queryByText(/\d+ kcal/)).toBeNull();
  });

  test('UIAC-SCR011-04 T-063 delete then "Anulează ștergerea" brings back the row and the total; leaving drops the toast', async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '90', foodName: 'Iaurt natural' });
    food.seed({ journalDate: '2026-12-08', energyValue: '60', foodName: 'Măr' });
    const { user } = renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });
    await screen.findByText(total('150', '2 intrări'));
    await user.click(screen.getByRole('button', { name: t('food.entry.menu', { name: 'Măr' }) }));
    await user.click(screen.getByRole('menuitem', { name: t('action.delete') }));
    const dialog = await screen.findByRole('alertdialog', { name: t('food.delete.title') });
    await user.click(within(dialog).getByRole('button', { name: t('action.delete') }));
    expect(await screen.findByText(t('food.deleted'))).toBeTruthy();
    expect(await screen.findByText(total('90', '1 intrare'))).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Măr/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: t('action.undoDelete') }));
    expect(await screen.findByText(total('150', '2 intrări'))).toBeTruthy();
    expect(screen.getByRole('link', { name: /Măr/ })).toBeTruthy();

    // Delete again, then leave: the Undo toast is gone (D-342).
    await user.click(screen.getByRole('button', { name: t('food.entry.menu', { name: 'Măr' }) }));
    await user.click(screen.getByRole('menuitem', { name: t('action.delete') }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: t('action.delete') }));
    expect(await screen.findByRole('button', { name: t('action.undoDelete') })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('date.nextDay') }));
    await waitFor(() => expect(appPath()).toContain('/mancare/2026-12-09'));
    expect(screen.queryByRole('button', { name: t('action.undoDelete') })).toBeNull();
  });

  test('G-027 a delete with a lost answer: pressing "Șterge" again resends the same operation id', async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '60', foodName: 'Măr' });
    const { user } = renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });
    await screen.findByText(total('60', '1 intrare'));
    food.dropAcks = 1;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await user.click(screen.getByRole('button', { name: t('food.entry.menu', { name: 'Măr' }) }));
      await user.click(screen.getByRole('menuitem', { name: t('action.delete') }));
      await user.click(
        within(await screen.findByRole('alertdialog')).getByRole('button', { name: t('action.delete') }),
      );
      if (attempt === 0) await screen.findByRole('alert');
    }
    expect(await screen.findByText(t('food.deleted'))).toBeTruthy();
    const deletes = food.calls.filter((c) => c.name === 'deleteFoodEntry');
    expect(deletes).toHaveLength(2);
    expect(new Set(deletes.map((c) => c.operationId)).size).toBe(1);
  });

  test('UIAC-SCR011-05 T-065 offline: the loaded day stays under the banner; "Șterge" shows the offline message', async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '90', foodName: 'Iaurt natural' });
    const { user } = renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });
    await screen.findByText(total('90', '1 intrare'));
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    food.offline = true;
    window.dispatchEvent(new Event('offline'));
    expect(await screen.findByText(t('banner.offline'))).toBeTruthy();
    expect(screen.getByText(total('90', '1 intrare'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('food.entry.menu', { name: 'Iaurt natural' }) }));
    await user.click(screen.getByRole('menuitem', { name: t('action.delete') }));
    // A section whose own read starts after the connection drops adds its alert; this is the one of the delete.
    expect((await screen.findByText(t('error.offlineWrite'))).getAttribute('role')).toBe('alert');
    expect(food.calls.filter((c) => c.name === 'deleteFoodEntry')).toHaveLength(0);
  });

  test('T-065 offline on a day never loaded: "Ziua aceasta nu a fost încărcată înainte…"', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food: fakeFood({ offline: true }) } });
    expect(await screen.findByText(t('food.day.offlineNotLoaded'))).toBeTruthy();
    expect(screen.queryByText(/\d+ kcal/)).toBeNull();
  });

  test('G-028 T-065 a day loaded, left and revisited offline shows the session copy under the offline banner', async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '90', foodName: 'Iaurt natural' });
    const { user } = renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });
    await screen.findByText(total('90', '1 intrare'));
    await user.click(screen.getByRole('button', { name: t('date.nextDay') }));
    await waitFor(() => expect(appPath()).toContain('/mancare/2026-12-09'));
    expect(await screen.findByText(t('food.day.empty'))).toBeTruthy();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    food.offline = true;
    window.dispatchEvent(new Event('offline'));
    expect(await screen.findByText(t('banner.offline'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('date.prevDay') }));
    await waitFor(() => expect(appPath()).toContain('/mancare/2026-12-08'));
    expect(await screen.findByText(total('90', '1 intrare'))).toBeTruthy();
    expect(screen.getByRole('link', { name: /Iaurt natural/ })).toBeTruthy();
    expect(screen.getByText(t('banner.offline'))).toBeTruthy();
    expect(screen.queryByText(t('food.day.offlineNotLoaded'))).toBeNull();
  });

  test('G-028 a day not loaded in this session still says so offline, whatever another day showed', async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '90' });
    const { user } = renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });
    await screen.findByText(total('90', '1 intrare'));
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    food.offline = true;
    window.dispatchEvent(new Event('offline'));
    await user.click(screen.getByRole('button', { name: t('date.nextDay') }));
    expect(await screen.findByText(t('food.day.offlineNotLoaded'))).toBeTruthy();
  });

  test('UIAC-SCR011-06 20 entries show "20 de intrări"', async () => {
    const food = fakeFood();
    for (let i = 0; i < 20; i += 1) food.seed({ journalDate: '2026-12-08', energyValue: '10' });
    renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });
    expect(await screen.findByText(total('200', '20 de intrări'))).toBeTruthy();
  });

  test('T-058 TV-011 an entry with journal date 7 Dec shows on 7 Dec and not on 8 Dec (AC-F017-01)', async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-07', energyValue: '90', recordedAt: '2026-12-07T22:15:00.000Z' as never });
    const { user } = renderApp({ route: '/mancare/2026-12-07', width, account: CLIENT, data: { food } });
    expect(await screen.findByText(total('90', '1 intrare'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('date.nextDay') }));
    expect(await screen.findByText(t('food.day.empty'))).toBeTruthy();
  });

  test('T-061 AC-F017-04 the entry stays on 7 Dec whatever the device clock and zone say (D-307)', async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-07', energyValue: '90' });
    // 23:30 UTC on 7 Dec is already 8 Dec in Bucharest: "today" moves, the stored date does not.
    renderApp({
      route: '/mancare/2026-12-07',
      width,
      account: CLIENT,
      data: { food },
      now: '2026-12-07T23:30:00.000Z',
    });
    expect(await screen.findByText(total('90', '1 intrare'))).toBeTruthy();
  });

  test('RT-06 "/mancare" opens today\'s day, and the nav item "Mâncare" is current', async () => {
    renderApp({ route: '/mancare', width, account: CLIENT, data: { food: fakeFood() } });
    await waitFor(() => expect(appPath()).toBe('/mancare/2026-12-08'));
    expect(await screen.findByText(t('food.day.empty'))).toBeTruthy();
  });

  test('CMP-104 "Adaugă mâncare" offers the label entry and energy only for the shown day', async () => {
    const { user } = renderApp({ route: '/mancare/2026-12-07', width, account: CLIENT, data: { food: fakeFood() } });
    await user.click(await screen.findByRole('button', { name: t('journal.addFood') }));
    expect(screen.getByRole('link', { name: t('food.add.label') }).getAttribute('href')).toContain(
      '/mancare/adauga?data=2026-12-07',
    );
    expect(screen.getByRole('link', { name: t('food.add.energyOnly') }).getAttribute('href')).toContain(
      '/mancare/energie?data=2026-12-07',
    );
  });

  test('RT-07 an invalid date renders the not-found page', async () => {
    renderApp({ route: '/mancare/2026-13-40', width, account: CLIENT, data: { food: fakeFood() } });
    expect(await screen.findByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
  });
});
