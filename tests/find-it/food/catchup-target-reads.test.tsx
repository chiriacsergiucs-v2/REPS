// Test catch-up for Task 877 (web TargetProgress with a failed water, nutrients or targets read, F-095), the row of
// planning/test-gaps.md: an unread amount says so and is never shown as 0; a failed targets read offers Retry.
import { screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { tW2Mobile } from '@reps/i18n/w2mobile';
import type { NutrientTarget } from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { fakeFood, OWNER, type FakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS, type Width } from '../setup.tsx';
import '../modules/food.ts';

const offline = async () => err({ kind: 'offline' as const });

function world(): FakeFood {
  const food = fakeFood();
  const target = (id: string, nutrient: NutrientTarget['nutrient'], amount: string, unit: NutrientTarget['unit']) =>
    food.targets.push({
      id: id as Uuid,
      clientId: OWNER,
      nutrient,
      amount: amount as Decimal,
      unit,
      weekday: null,
      effectiveFrom: '2026-12-01' as CivilDate,
      revision: 1,
    });
  target('t1', 'water', '2000', 'ml');
  target('t2', 'fibre', '30', 'g');
  food.seed({ journalDate: '2026-12-08', energyValue: '100', fibrePerBasis: '4' as Decimal });
  return food;
}

const unread = (nutrient: 'water' | 'fibre') =>
  tW2Mobile('food.progress.targetUnread', {
    nutrient: t(`food.nutrient.${nutrient}`),
    target: nutrient === 'water' ? '2.000' : '30',
    unit: t(nutrient === 'water' ? 'food.measure.ml' : 'food.measure.g'),
  });
const read = (nutrient: 'water' | 'fibre', logged: string) =>
  t('food.progress.target', {
    nutrient: t(`food.nutrient.${nutrient}`),
    logged,
    target: nutrient === 'water' ? '2.000' : '30',
    unit: t(nutrient === 'water' ? 'food.measure.ml' : 'food.measure.g'),
  });

const list = () => screen.findByRole('list', { name: t('food.targets.title') });
const open = (width: Width, food: FakeFood) =>
  renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });

describe.each(WIDTHS)('Task 877 target progress at %i px', (width) => {
  test('a failed water read says the water is unread; the nutrient still shows its amount', async () => {
    const food = world();
    food.getWaterDay = offline;
    open(width, food);
    const targets = within(await list());
    expect(targets.getByText(unread('water'))).toBeTruthy();
    expect(targets.getByText(read('fibre', '4'))).toBeTruthy();
    expect(targets.queryByText(read('water', '0'))).toBeNull();
  });

  test('a failed nutrients read says the nutrient is unread; water still shows its amount', async () => {
    const food = world();
    food.getDayNutrients = offline;
    open(width, food);
    const targets = within(await list());
    expect(targets.getByText(unread('fibre'))).toBeTruthy();
    expect(targets.getByText(read('water', '0'))).toBeTruthy();
    expect(targets.queryByText(read('fibre', '0'))).toBeNull();
  });

  test('a failed targets read shows the error with Retry, which reads again', async () => {
    const food = world();
    const getTargets = food.getNutrientTargets.bind(food);
    food.getNutrientTargets = offline;
    const { user } = open(width, food);
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.generic'));
    expect(screen.queryByRole('list', { name: t('food.targets.title') })).toBeNull();
    food.getNutrientTargets = getTargets;
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(within(await list()).getByText(read('fibre', '4'))).toBeTruthy();
  });
});
