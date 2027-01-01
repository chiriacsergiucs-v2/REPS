// Audit batch B049 (P6-20, F-099): own foods are drawn 30 at a time, more on request, and what is typed stays.
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { PersonalFood } from '@reps/domain-food';
import { ok } from '@reps/shared/result';
import { foodPersonalFoods } from '../../../apps/web/src/domains/food/index.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const FOODS = Array.from({ length: 35 }, (_, i) => ({
  id: `f${i + 1}`,
  clientId: CLIENT.id,
  revision: 1,
  name: `Aliment ${i + 1}`,
  basis: 'per_100_g',
  energyUnit: 'kcal',
  energyValue: '100',
})) as unknown as PersonalFood[];

describe.each(WIDTHS)('SCR-072 paging at %i px', (width) => {
  test('30 rows first, the rest on request; typed values stay', async () => {
    // Serving controls have their own tests; without them each row is light.
    vi.stubGlobal('__FEATURE_F_030__', false);
    vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok(FOODS));
    const { user } = renderApp({ route: '/mancare/alimente-proprii', width, account: CLIENT });
    expect(await screen.findByText('Aliment 30')).toBeTruthy();
    expect(screen.queryByText('Aliment 31')).toBeNull();
    const name = screen.getByRole('textbox', { name: t('food.personal.name') });
    await user.type(name, 'Ciorbă');
    const amount = screen.getAllByRole('textbox', { name: new RegExp(`^${t('food.detail.portion')}`) })[0];
    await user.type(amount as HTMLElement, '150');
    await user.click(screen.getByRole('button', { name: t('food.personal.more') }));
    expect(screen.getByText('Aliment 35')).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('food.personal.more') })).toBeNull();
    expect((name as HTMLInputElement).value).toBe('Ciorbă');
    expect((amount as HTMLInputElement).value).toBe('150');
  });
});
