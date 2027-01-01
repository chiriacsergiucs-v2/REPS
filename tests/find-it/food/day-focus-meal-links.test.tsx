// SCR-011: where the focus lands after a delete and around the meal move panel (A11y focus, F-017, F-103), and the meal
// rows' search, scan and add links by name (Task 919, F-038; also meal and date in the links, Task 904). The meal slot
// adapter is the app's own object with its read replaced.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tSlot } from '@reps/i18n/w4food';
import type { MealSlot } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { foodMealSlots } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood, type FakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const DAY = '/mancare/2026-12-08';
const S1 = '5107a000-0000-4000-8000-000000000001' as Uuid;
const S2 = '5107a000-0000-4000-8000-000000000002' as Uuid;
const SLOTS: MealSlot[] = [
  { id: S1, label: 'Mic dejun', position: 1, revision: 1 },
  { id: S2, label: 'Prânz', position: 2, revision: 1 },
];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const meals = () => vi.spyOn(foodMealSlots, 'listMealSlots').mockImplementation(async () => ok(SLOTS));

function seed(food: FakeFood, names: string[]) {
  for (const foodName of names) food.seed({ journalDate: '2026-12-08', energyValue: '100', foodName, mealSlotId: S1 });
}

const menuName = (name: string) => t('food.entry.menu', { name });

describe.each(WIDTHS)('SCR-011 focus at %i px', (width) => {
  const open = (food: FakeFood) => renderApp({ route: DAY, width, account: CLIENT, data: { food } });

  const remove = async (user: ReturnType<typeof open>['user'], name: string) => {
    await user.click(await screen.findByRole('button', { name: menuName(name) }));
    await user.click(screen.getByRole('menuitem', { name: t('action.delete') }));
    const dialog = await screen.findByRole('alertdialog', { name: t('food.delete.title') });
    await user.click(within(dialog).getByRole('button', { name: t('action.delete') }));
    await waitFor(() => expect(screen.queryByRole('button', { name: menuName(name) })).toBeNull());
  };

  test('after a delete the focus lands on the next entry', async () => {
    meals();
    const food = fakeFood();
    seed(food, ['Iaurt', 'Baton']);
    const { user } = open(food);
    await remove(user, 'Iaurt');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('link', { name: /Baton/ })));
  });

  test('after the last entry is deleted the focus lands on the screen heading', async () => {
    meals();
    const food = fakeFood();
    seed(food, ['Iaurt']);
    const { user } = open(food);
    await remove(user, 'Iaurt');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
  });

  const openMove = async (user: ReturnType<typeof open>['user']) => {
    await waitFor(() =>
      expect(screen.getByRole('link', { name: /Iaurt/ }).closest('section')?.getAttribute('aria-label')).toBe(
        'Mic dejun',
      ),
    );
    await user.click(screen.getByRole('button', { name: menuName('Iaurt') }));
    await user.click(screen.getByRole('menuitem', { name: tSlot('food.entry.slot.move') }));
    return within(screen.getByRole('group', { name: tSlot('food.entry.slot.moveName', { name: 'Iaurt' }) }));
  };

  test('the move panel takes the focus and gives it back to the row menu on cancel', async () => {
    meals();
    const food = fakeFood();
    seed(food, ['Iaurt']);
    const { user } = open(food);
    const panel = await openMove(user);
    expect(document.activeElement).toBe(panel.getByRole('button', { name: 'Mic dejun' }));
    await user.click(panel.getByRole('button', { name: t('action.cancel') }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: menuName('Iaurt') })));
  });

  test('after a move the focus is back on the row menu', async () => {
    meals();
    const food = fakeFood();
    seed(food, ['Iaurt']);
    const { user } = open(food);
    const panel = await openMove(user);
    await user.click(panel.getByRole('button', { name: 'Prânz' }));
    expect(await screen.findByText(tSlot('food.meals.slotSaved'))).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: menuName('Iaurt') })));
  });
});

describe.each(WIDTHS)('SCR-011 meal rows at %i px', (width) => {
  const open = () => renderApp({ route: DAY, width, account: CLIENT, data: { food: fakeFood() } });
  const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href') ?? '';

  test('each meal has its search, scan and add link by name, carrying the date and the meal', async () => {
    meals();
    open();
    await screen.findByRole('link', { name: tSlot('food.entry.slot.add', { slot: 'Prânz' }) });
    for (const slot of SLOTS) {
      for (const [name, path] of [
        [t('food.catalog.search.forMeal', { slot: slot.label }), '/mancare/cauta'],
        [t('food.scan.forMeal', { slot: slot.label }), '/mancare/scaneaza'],
        [tSlot('food.entry.slot.add', { slot: slot.label }), '/mancare/adauga'],
      ] as const) {
        expect(href(name)).toContain(`${path}?`);
        expect(href(name)).toContain('data=2026-12-08');
        expect(href(name)).toContain(`masa=${slot.id}`);
      }
    }
  });

  test('with F-015 off a meal has no scan link', async () => {
    vi.stubGlobal('__FEATURE_F_015__', false);
    meals();
    open();
    await screen.findByRole('link', { name: tSlot('food.entry.slot.add', { slot: 'Prânz' }) });
    expect(screen.queryByRole('link', { name: t('food.scan.forMeal', { slot: 'Prânz' }) })).toBeNull();
    expect(screen.getByRole('link', { name: t('food.catalog.search.forMeal', { slot: 'Prânz' }) })).toBeTruthy();
  });
});
