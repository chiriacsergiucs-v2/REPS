// SCR-011 goal, nutrient and target progress (F-093, F-094, F-095; screens.md; ui-tests.md §3): UIAC-SCR011-12..14 at
// 390 and 1280 px with the in-memory food `data/` fake; T-277 (goal line, none for a kJ-only day), T-268 (nutrient
// totals with "without value" count), T-285 (target progress). Nothing is converted or summed across units (D-302).
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { fakeFood, OWNER } from '../fakes/food.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const ROUTE = '/mancare/2026-12-08';
afterEach(() => {
  vi.restoreAllMocks();
});

const ownGoal = (food: ReturnType<typeof fakeFood>, value: string) =>
  food.goals.push({
    id: '00000000-0000-4000-8000-0000000000f1' as Uuid,
    clientId: OWNER,
    setBy: OWNER,
    energy: { value: value as Decimal, unit: 'kcal' },
    proteinG: null,
    fatG: null,
    carbohydrateG: null,
    effectiveFrom: '2026-12-01' as CivilDate,
    revision: 1,
  });
const label = { basis: 'per_100_g' as const, portionQuantity: '100' as Decimal };

describe.each(WIDTHS)('SCR-011 goals at %i px', (width) => {
  test('UIAC-SCR011-12 T-277 "Obiectiv: 150 din 2.000 kcal" for a kcal day; no goal line for a kJ-only day', async () => {
    const food = fakeFood();
    ownGoal(food, '2000');
    food.seed({ journalDate: '2026-12-08', energyValue: '150' });
    food.seed({ journalDate: '2026-12-09', energyValue: '600', energyUnit: 'kJ' });
    const { unmount } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    const caption = t('food.progress.of', { goal: '2.000 kcal' });
    expect(await screen.findByText((_, el) => el?.tagName === 'P' && el.textContent === `150 ${caption}`)).toBeTruthy();
    // The logged energy is written once: the totals line keeps only the count and the coverage note.
    expect(screen.getByText(t('food.day.entriesOnly', { entries: '1 intrare' }))).toBeTruthy();
    expect(screen.getByRole('link', { name: t('food.goals.link') })).toBeTruthy();
    expectHeadingOutline();
    unmount();
    renderApp({ route: '/mancare/2026-12-09', width, account: CLIENT, data: { food } });
    expect(await screen.findByText(t('food.day.totalKjOnly', { kj: '600', entries: '1 intrare' }))).toBeTruthy();
    expect(screen.queryByText(/din 2\.000 kcal/)).toBeNull();
  });

  test('UIAC-SCR011-13 T-268 fibre 4 g and 2 g with one entry without: "Fibre: 6 g" and "1 intrare fără valoare"', async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '60', ...label, fibrePerBasis: '4' as Decimal });
    food.seed({ journalDate: '2026-12-08', energyValue: '60', ...label, fibrePerBasis: '2' as Decimal });
    food.seed({ journalDate: '2026-12-08', energyValue: '60', ...label });
    renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    expect(await screen.findByText('Fibre: 6 g')).toBeTruthy();
    expect(screen.getByText(t('food.nutrient.withoutOne'))).toBeTruthy();
    // A nutrient no entry carries is not shown, and never as 0.
    expect(screen.queryByText(/Sodiu: /)).toBeNull();
  });

  test('UIAC-SCR011-14 T-285 targets: "Fibre: 6 din 25 g" and "Apă: 750 din 2.000 ml"', async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '60', ...label, fibrePerBasis: '6' as Decimal });
    food.water.set('w1', {
      id: '00000000-0000-4000-8000-0000000000e1' as Uuid,
      clientId: OWNER,
      journalDate: '2026-12-08' as CivilDate,
      amountMl: 750,
      entryZone: 'Europe/Bucharest' as never,
      deletedAt: null,
      revision: 1,
    });
    const base = { clientId: OWNER, weekday: null, effectiveFrom: '2026-12-01' as CivilDate, revision: 1 };
    food.targets.push(
      {
        ...base,
        id: '00000000-0000-4000-8000-0000000000d1' as Uuid,
        nutrient: 'fibre',
        amount: '25' as Decimal,
        unit: 'g',
      },
      {
        ...base,
        id: '00000000-0000-4000-8000-0000000000d2' as Uuid,
        nutrient: 'water',
        amount: '2000' as Decimal,
        unit: 'ml',
      },
    );
    renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    expect(await screen.findByText('Fibre: 6 din 25 g')).toBeTruthy();
    expect(await screen.findByText('Apă: 750 din 2.000 ml')).toBeTruthy();
  });
});
