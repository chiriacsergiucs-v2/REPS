// Test catch-up for Task 231, the "absent when F-124 is off" part of its row in planning/test-gaps.md. The food route
// binds the section when its module loads, so the constant is stubbed before any import, in a file of its own.
import { screen } from '@testing-library/react';
import { afterAll, expect, test, vi } from 'vitest';
import { tMeals } from '@reps/i18n/w1food';
import { foodMealSlots } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

vi.hoisted(() => {
  vi.stubGlobal('__FEATURE_F_124__', false);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

test.each(WIDTHS)('with F-124 off the day view at %i px has no meal names section and reads none', async (width) => {
  const list = vi.spyOn(foodMealSlots, 'listMealSlots').mockResolvedValue({ ok: true, value: [] });
  const food = fakeFood();
  food.seed({ journalDate: '2026-12-08', energyValue: '150', foodName: 'Iaurt' });
  renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });
  await screen.findByRole('link', { name: /Iaurt/ });
  expect(screen.queryByRole('heading', { name: tMeals('food.meals.renameHeading') })).toBeNull();
  expect(screen.queryByRole('button', { name: tMeals('food.meals.rename') })).toBeNull();
  expect(list).not.toHaveBeenCalled();
});
