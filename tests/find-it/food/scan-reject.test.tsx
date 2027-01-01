// Task 334 (UI-145): a wrongly scanned product can be rejected. What the person typed stays, what the product filled goes,
// and the search by name keeps the day.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { CatalogProduct } from '@reps/domain-food';
import { ok } from '@reps/shared/result';
import { catalogReads, foodMealSlots, foodPersonalFoods } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/food.ts';

const CODE = '4006381333931';
const PRODUCT = {
  id: 'dddddddd-1111-4000-8000-000000000001',
  source: 'curated',
  sourceCode: '1',
  name: 'Iaurt scanat',
  gtin: CODE,
  energyKcalPer100g: '60',
  proteinPer100g: null,
  fatPer100g: null,
  carbohydratePer100g: null,
  fetchedAt: '2026-12-01T00:00:00.000Z',
} as unknown as CatalogProduct;

beforeEach(() => {
  vi.stubGlobal(
    'BarcodeDetector',
    class {
      detect = vi
        .fn()
        .mockResolvedValueOnce([{ rawValue: CODE, format: 'ean_13' }])
        .mockResolvedValue([]);
    },
  );
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => undefined }] }) },
  });
  vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(4);
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  // F-028 asks the own foods before the catalog.
  vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok([]));
  vi.spyOn(foodMealSlots, 'listMealSlots').mockImplementation(async () => ok([]));
  vi.spyOn(catalogReads, 'lookupGtin').mockImplementation(async () => ok(PRODUCT));
});
afterEach(() => {
  delete (navigator as { mediaDevices?: unknown }).mediaDevices;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('rejecting a scanned product', () => {
  test('writing the label instead keeps the portion typed and drops the product values', async () => {
    const { user } = renderApp({ route: '/mancare/scaneaza', account: CLIENT, data: { food: fakeFood() } });
    const name = await screen.findByRole<HTMLInputElement>('textbox', { name: t('food.form.name') });
    const portion = screen.getByRole<HTMLInputElement>('textbox', { name: t('food.form.portion') });
    await user.type(portion, '150');
    await user.click(screen.getByRole('button', { name: t('food.scan.fallback.reject') }));
    await user.click(await screen.findByRole('button', { name: t('food.scan.fallback.enterLabel') }));
    await waitFor(() => expect(name.value).toBe(''));
    expect(portion.value).toBe('150');
    expect(screen.queryByRole('button', { name: t('food.scan.fallback.reject') })).toBeNull();
  });

  test('searching by name instead keeps the day of the form', async () => {
    const { user } = renderApp({
      route: '/mancare/scaneaza?data=2026-12-05',
      account: CLIENT,
      data: { food: fakeFood() },
    });
    await screen.findByRole('textbox', { name: t('food.form.name') });
    await user.click(screen.getByRole('button', { name: t('food.scan.fallback.reject') }));
    await user.click(await screen.findByRole('button', { name: t('food.scan.fallback.searchName') }));
    await waitFor(() => expect(window.location.search).toContain('data=2026-12-05'));
    expect(screen.queryByRole('button', { name: t('food.scan.fallback.reject') })).toBeNull();
  });
});
