// SCR-014 Food entry (screens.md; ui-tests.md §3): UIAC-SCR014-01..04 at 390 and 1280 px with the in-memory food
// `data/` fake, and the screen part of T-029, T-128, T-121, T-125 and T-130 (AC-F006-01, AC-F006-03, AC-F033-03,
// AC-F033-04). A nutrient the person did not enter is "necunoscut", never 0 (BR-008).
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '../../../src/platform/i18n/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';

const appPath = () => `${window.location.pathname}${window.location.search}`;
const nextTo = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling?.textContent;

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(WIDTHS)('SCR-014 at %i px', (width) => {
  test('UIAC-SCR014-01 T-029 no protein value: "Proteine" is followed by "necunoscut" and no "0 g" exists', async () => {
    const food = fakeFood();
    const entry = food.seed({
      journalDate: '2026-12-07',
      energyValue: '90',
      foodName: 'Iaurt',
      fatPerBasis: '3.5' as never,
    });
    renderApp({ route: `/mancare/intrare/${entry.id}`, width, account: CLIENT, data: { food } });
    expect(await screen.findByRole('heading', { level: 1, name: 'Iaurt' })).toBeTruthy();
    expect(nextTo(t('nutrient.protein'))).toBe(t('nutrient.unknown'));
    expect(nextTo(t('nutrient.fat'))).toBe('3,5 g');
    expect(screen.queryByText(/^0 g$/)).toBeNull();
    expectHeadingOutline();
  });

  test('T-128 AC-F033-03 an energy-only entry shows protein, fat and carbohydrate as "necunoscut"', async () => {
    const food = fakeFood();
    const entry = food.seed({
      journalDate: '2026-12-07',
      energyValue: '500',
      route: 'energy_only',
      basis: 'whole_portion',
    });
    renderApp({ route: `/mancare/intrare/${entry.id}`, width, account: CLIENT, data: { food } });
    await screen.findByRole('heading', { level: 1, name: t('food.entry.unnamed') });
    for (const key of ['nutrient.protein', 'nutrient.fat', 'nutrient.carbs'] as const) {
      expect(nextTo(t(key))).toBe(t('nutrient.unknown'));
    }
    expect(screen.getByText(t('food.entry.energyOnly'), { selector: '.tag, .tag *, span' })).toBeTruthy();
  });

  test('UIAC-SCR014-02 T-130 an energy-only entry offers "Înlocuiește…"; replacing it leaves one entry on the day', async () => {
    const food = fakeFood();
    const entry = food.seed({
      journalDate: '2026-12-07',
      energyValue: '500',
      route: 'energy_only',
      basis: 'whole_portion',
    });
    const { user } = renderApp({ route: `/mancare/intrare/${entry.id}`, width, account: CLIENT, data: { food } });
    await user.click(await screen.findByRole('link', { name: t('food.detail.replace') }));
    expect(await screen.findByText(t('food.form.replaces', { date: '7 dec.' }))).toBeTruthy();
    await user.type(screen.getByRole('textbox', { name: t('food.form.value') }), '250');
    await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await user.click(screen.getByRole('radio', { name: t('food.basis.per100g') }));
    await user.type(screen.getByRole('textbox', { name: t('food.form.portion') }), '200');
    await user.click(screen.getByRole('button', { name: t('food.form.save') }));
    await waitFor(() => expect(appPath()).toBe('/mancare/2026-12-07'));
    expect(await screen.findByText(t('food.day.total', { kcal: '500', entries: '1 intrare' }))).toBeTruthy();
    expect(screen.queryByText(t('food.entry.energyOnly'))).toBeNull();
    expect(food.entries.get(entry.id)?.replacedBy).not.toBeNull();
  });

  test('UIAC-SCR014-02 a label entry has no "Înlocuiește…"', async () => {
    const food = fakeFood();
    const entry = food.seed({ journalDate: '2026-12-07', energyValue: '90' });
    renderApp({ route: `/mancare/intrare/${entry.id}`, width, account: CLIENT, data: { food } });
    await screen.findByRole('link', { name: t('action.edit') });
    expect(screen.queryByRole('link', { name: t('food.detail.replace') })).toBeNull();
  });

  test('UIAC-SCR014-03 T-063 "Șterge" keeps SCR-014 with "Intrarea a fost ștearsă.", Undo and the day link', async () => {
    const food = fakeFood();
    const entry = food.seed({ journalDate: '2026-12-07', energyValue: '90', foodName: 'Măr' });
    const { user } = renderApp({ route: `/mancare/intrare/${entry.id}`, width, account: CLIENT, data: { food } });
    await user.click(await screen.findByRole('button', { name: t('action.delete') }));
    const dialog = await screen.findByRole('alertdialog', { name: t('food.delete.title') });
    await user.click(within(dialog).getByRole('button', { name: t('action.delete') }));
    expect(await screen.findByText(t('food.detail.deleted'))).toBeTruthy();
    expect(appPath()).toBe(`/mancare/intrare/${entry.id}`);
    // UIAC-SCR014-03 names "Mergi la ziua 7 dec." without the year: the entry is in the current year (G-029).
    const dayLink = screen.getByRole('link', { name: 'Mergi la ziua 7 dec.' });
    expect(dayLink.getAttribute('href')).toContain('/mancare/2026-12-07');
    expect(food.entries.get(entry.id)?.deletedAt).not.toBeNull();
    await user.click(screen.getByRole('button', { name: t('action.undoDelete') }));
    await waitFor(() => expect(screen.queryByText(t('food.detail.deleted'))).toBeNull());
    expect(food.entries.get(entry.id)?.deletedAt).toBeNull();
    expect(screen.getByRole('button', { name: t('action.delete') })).toBeTruthy();
  });

  test('UIAC-SCR014-04 SCR-011 → SCR-014 → "Înapoi" → system Back does not show SCR-014 again', async () => {
    const food = fakeFood();
    const entry = food.seed({ journalDate: '2026-12-07', energyValue: '90', foodName: 'Măr' });
    const { user } = renderApp({ route: '/mancare/2026-12-07', width, account: CLIENT, data: { food } });
    await user.click(await screen.findByRole('link', { name: /Măr/ }));
    await waitFor(() => expect(appPath()).toBe(`/mancare/intrare/${entry.id}`));
    await user.click(await screen.findByRole('button', { name: t('action.back') }));
    await waitFor(() => expect(appPath()).toBe('/mancare/2026-12-07'));
    window.history.back();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(appPath()).not.toBe(`/mancare/intrare/${entry.id}`);
    expect(screen.queryByRole('heading', { level: 1, name: 'Măr' })).toBeNull();
  });

  test('T-121 T-125 "Copiat din" links a live source and is hidden once the source is deleted (BR-014)', async () => {
    const food = fakeFood();
    const source = food.seed({ journalDate: '2026-12-06', energyValue: '90' });
    const copy = food.seed({ journalDate: '2026-12-07', energyValue: '90', route: 'copy', copiedFrom: source.id });
    const first = renderApp({ route: `/mancare/intrare/${copy.id}`, width, account: CLIENT, data: { food } });
    // The wireframe's "Copiat din  6 dec. (link)"; "Data în jurnal" keeps the year ("7 dec. 2026").
    const link = await screen.findByRole('link', { name: '6 dec.' });
    expect(nextTo(t('food.form.date'))).toBe('7 dec. 2026');
    expect(link.getAttribute('href')).toContain(`/mancare/intrare/${source.id}`);
    first.unmount();
    food.entries.set(source.id, { ...source, deletedAt: '2026-12-08T09:00:00.000Z' as never });
    renderApp({ route: `/mancare/intrare/${copy.id}`, width, account: CLIENT, data: { food } });
    await screen.findByText(t('food.route.copy'));
    expect(screen.queryByText(t('food.detail.copiedFrom'))).toBeNull();
  });

  test('SCR-014 G-029 (screens.md date year rule) an entry of an earlier year keeps the year in the day link: "Mergi la ziua 7 dec. 2025"', async () => {
    const food = fakeFood();
    const entry = food.seed({ journalDate: '2025-12-07', energyValue: '90', foodName: 'Măr' });
    const { user } = renderApp({ route: `/mancare/intrare/${entry.id}`, width, account: CLIENT, data: { food } });
    await user.click(await screen.findByRole('button', { name: t('action.delete') }));
    const dialog = await screen.findByRole('alertdialog', { name: t('food.delete.title') });
    await user.click(within(dialog).getByRole('button', { name: t('action.delete') }));
    expect(await screen.findByRole('link', { name: 'Mergi la ziua 7 dec. 2025' })).toBeTruthy();
  });

  test('an absent entry says "Intrarea nu mai există."', async () => {
    renderApp({
      route: '/mancare/intrare/00000000-0000-4000-8000-ffffffffffff',
      width,
      account: CLIENT,
      data: { food: fakeFood() },
    });
    // The missing state is an EmptyState under the screen's h1, with a button back to the day (stage-5 design).
    expect(await screen.findByRole('heading', { level: 1, name: t('food.day.title') })).toBeTruthy();
    expect(screen.getByText(t('food.detail.missing'))).toBeTruthy();
  });
});
