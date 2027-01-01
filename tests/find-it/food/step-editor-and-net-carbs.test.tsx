// Test-gap rows: the step editor's leave prompt and 100-step limit (Tasks 179, 183), and the net-carbohydrate switch
// when its setting cannot be read (audit batch B033, P1-50).
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tPrep } from '@reps/i18n/food-prep';
import type { FoodSettingsData, Recipe } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { foodPrep, foodRecipes } from '../../../apps/web/src/domains/food/index.ts';
import { NetCarbsSection } from '../../../apps/web/src/domains/food/ui/NetCarbsSection.tsx';
import { axeViolations, CLIENT, renderApp } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => vi.restoreAllMocks());

const ID = 'cccccccc-1111-4000-8000-000000000001' as Uuid;

function open(count: number) {
  const recipe = { id: ID, name: 'Pilaf', batchWeightGrams: '600', ingredients: [], sourceUrl: null, revision: 4 };
  vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () => ok([recipe as unknown as Recipe]));
  vi.spyOn(foodRecipes, 'getNutrition').mockImplementation(async () => ok(null));
  vi.spyOn(foodRecipes, 'getPer100g').mockImplementation(async () => ok(null));
  vi.spyOn(foodRecipes, 'listIngredientNames').mockImplementation(async () => ok([]));
  vi.spyOn(foodPrep, 'listSteps').mockImplementation(async () =>
    ok(Array.from({ length: count }, (_, i) => ({ position: i + 1, text: `Pas ${i}`, minutes: null }))),
  );
  return renderApp({ route: `/mancare/reteta/${ID}`, account: CLIENT });
}
const add = () => screen.findByRole('button', { name: tPrep('food.steps.add') });
const step = (n: number) => screen.queryByRole('textbox', { name: tPrep('food.steps.text', { n: String(n) }) });

describe('the step editor', () => {
  test('a hundred steps take no more', async () => {
    const { user } = open(100);
    await user.click(await add());
    expect(screen.getByText(tPrep('food.steps.tooMany'))).toBeTruthy();
    expect(step(101)).toBeNull();
  }, 20_000);

  test('leaving with an unsaved step asks first, and keeping stays', async () => {
    const { user } = open(1);
    await add();
    await user.type(step(1) as HTMLElement, ' nou');
    await user.click(screen.getByRole('button', { name: t('action.back') }));
    const prompt = await screen.findByRole('alertdialog', { name: t('dialog.discard.title') });
    await user.click(within(prompt).getByRole('button', { name: t('dialog.discard.keep') }));
    expect((step(1) as HTMLTextAreaElement).value).toBe('Pas 0 nou');
  });
});

test('a net-carb setting that cannot be read draws no switch until a retry reads it', async () => {
  const getSettings = vi
    .fn<FoodSettingsData['getSettings']>()
    .mockResolvedValueOnce(err({ kind: 'unavailable' } as never))
    .mockResolvedValue(ok({ netCarbsMode: true } as never));
  const props = {
    accountId: CLIENT.id,
    online: true,
    date: '2026-12-08' as CivilDate,
    entries: [],
    settings: { getSettings } as unknown as FoodSettingsData,
  } as unknown as ComponentProps<typeof NetCarbsSection>;
  render(<NetCarbsSection {...props} />);
  expect((await screen.findByRole('alert')).textContent).toBe(t('food.netCarbs.readFailed'));
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(await axeViolations()).toEqual([]);
  const name = t('a11y.itemAction', { action: t('action.retry'), item: t('food.netCarbs.toggle') });
  await userEvent.setup().click(screen.getByRole('button', { name }));
  const box = await screen.findByRole('checkbox', { name: t('food.netCarbs.toggle') });
  expect((box as HTMLInputElement).checked).toBe(true);
});
