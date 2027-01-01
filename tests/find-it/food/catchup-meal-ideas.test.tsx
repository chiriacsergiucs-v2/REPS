// Test catch-up for Task 315 (SCR-090 meal ideas, F-117; T-191, T-194, T-198, T-201), the row of planning/test-gaps.md.
// The ideas read is the app's own object with its call replaced; the goal comes from the food fake.
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { pluralText, t } from '@reps/i18n';
import type { MealIdeasResult } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { mealIdeasReads } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood, OWNER } from '../fakes/food.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const DAY = '2026-12-08' as CivilDate;
const ROUTE = `/mancare/idei?data=${DAY}`;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function withGoal() {
  const food = fakeFood();
  food.goals.push({
    id: 'g1' as Uuid,
    clientId: OWNER,
    setBy: OWNER,
    energy: { value: '2000' as Decimal, unit: 'kcal' },
    proteinG: null,
    fatG: null,
    carbohydrateG: null,
    effectiveFrom: '2026-12-01' as CivilDate,
    revision: 1,
  });
  return food;
}

const base = { journalDate: DAY, energyUnit: 'kcal' as const, remaining: '650' as Decimal, otherUnitRecipes: 0 };
const found: MealIdeasResult = {
  ...base,
  kind: 'ideas',
  ideas: [
    {
      id: 'i1' as Uuid,
      title: 'Supă de linte',
      portions: 4,
      energyPerPortion: '320' as Decimal,
      energyUnit: 'kcal',
      steps: [],
      ingredients: [],
      cookMinutes: null,
      costLevel: null,
    },
  ],
};
const answers = (result: MealIdeasResult) =>
  vi.spyOn(mealIdeasReads, 'getMealIdeas').mockImplementation(async () => ok(result));
const title = () => screen.findByRole('heading', { level: 1, name: t('food.ideas.title') });

describe.each(WIDTHS)('SCR-090 meal ideas at %i px', (width) => {
  test.each(['light', 'dark'] as const)(
    'T-194 T-198 the day view link leads to the ideas of that day (%s)',
    async (theme) => {
      const spy = answers(found);
      const { user } = renderApp({
        route: `/mancare/${DAY}`,
        width,
        theme,
        account: CLIENT,
        data: { food: withGoal() },
      });
      await user.click(await screen.findByRole('link', { name: t('food.ideas.link') }));
      expect(await title()).toBeTruthy();
      expect(await screen.findByText('Supă de linte')).toBeTruthy();
      expect(screen.getByText(pluralText(t('food.ideas.portions', { energy: '320 kcal', n: '4' }), 4))).toBeTruthy();
      expect(screen.getByText(t('food.ideas.remaining', { energy: '650 kcal' }))).toBeTruthy();
      expect(spy).toHaveBeenCalledWith({ journalDate: DAY, limitEnergy: '2000', energyUnit: 'kcal' });
      expectHeadingOutline();
    },
  );

  test('a day with no goal shows the no-goal message with a way to set one, and asks nothing', async () => {
    const spy = answers(found);
    renderApp({ route: ROUTE, width, account: CLIENT, data: { food: fakeFood() } });
    expect(await screen.findByText(t('food.ideas.noGoal'))).toBeTruthy();
    expect(screen.getByRole('link', { name: t('food.goals.link') })).toBeTruthy();
    expect(spy).not.toHaveBeenCalled();
    expectHeadingOutline();
  });

  test('an empty list shows its typed message', async () => {
    answers({ ...base, kind: 'none' });
    renderApp({ route: ROUTE, width, account: CLIENT, data: { food: withGoal() } });
    expect(await screen.findByText(t('food.ideas.empty'))).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t('food.ideas.listLabel') })).toBeNull();
    expectHeadingOutline();
  });

  test('a failed read shows the typed message and Retry reads again', async () => {
    const spy = vi.spyOn(mealIdeasReads, 'getMealIdeas').mockResolvedValueOnce(err({ kind: 'offline' }));
    spy.mockImplementation(async () => ok(found));
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food: withGoal() } });
    expect((await screen.findByRole('alert')).textContent).toBe(t('food.ideas.transport'));
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText('Supă de linte')).toBeTruthy();
  });

  test('T-201 with F-117 off the route is not found and nothing is read', async () => {
    vi.stubGlobal('__FEATURE_F_117__', false);
    const spy = answers(found);
    renderApp({ route: ROUTE, width, account: CLIENT, data: { food: withGoal() } });
    expect(await screen.findByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
    expect(spy).not.toHaveBeenCalled();
  });
});
