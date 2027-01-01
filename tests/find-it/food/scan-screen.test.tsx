// Task 254 (F-015, SCR-071): found, unknown, unreadable, camera refused, no code reader and camera released; Task 904:
// the meal and date of the scan link reach the saved entry. The browser's reader and camera are stubbed; the catalog
// read is the app's own object with its call replaced.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { CatalogProduct, MealSlot } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { catalogReads, foodMealSlots, foodPersonalFoods } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood, type FakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const CODE = '4006381333931';
const BAD_CHECK_DIGIT = '4006381333932';
const SLOT = '5107a000-0000-4000-8000-000000000002' as Uuid;
const SLOTS: MealSlot[] = [{ id: SLOT, label: 'Prânz', position: 1, revision: 1 }];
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

const detect = vi.fn<() => Promise<{ rawValue: string; format: string }[]>>();
const stopTrack = vi.fn();
const getUserMedia = vi.fn<() => Promise<MediaStream>>();

beforeEach(() => {
  detect.mockReset().mockResolvedValue([]);
  stopTrack.mockReset();
  getUserMedia
    .mockReset()
    .mockImplementation(async () => ({ getTracks: () => [{ stop: stopTrack }] }) as unknown as MediaStream);
  vi.stubGlobal(
    'BarcodeDetector',
    class {
      detect = detect;
    },
  );
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  // jsdom plays nothing: the video reports a ready frame so the scan reads it.
  vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(4);
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  // F-028 asks the own foods before the catalog.
  vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok([]));
  vi.spyOn(foodMealSlots, 'listMealSlots').mockImplementation(async () => ok(SLOTS));
});

afterEach(() => {
  delete (navigator as { mediaDevices?: unknown }).mediaDevices;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const read = (rawValue: string) => detect.mockResolvedValueOnce([{ rawValue, format: 'ean_13' }]);

describe.each(WIDTHS)('SCR-071 scan at %i px', (width) => {
  const open = (route = '/mancare/scaneaza', food: FakeFood = fakeFood()) =>
    renderApp({ route, width, account: CLIENT, data: { food } });

  test('a found product opens the label form and releases the camera', async () => {
    const lookup = vi.spyOn(catalogReads, 'lookupGtin').mockImplementation(async () => ok(PRODUCT));
    read(CODE);
    open();
    const name = await screen.findByRole('textbox', { name: t('food.form.name') });
    expect((name as HTMLInputElement).value).toBe('Iaurt scanat');
    expect(lookup).toHaveBeenCalledWith(CODE);
    expect(stopTrack).toHaveBeenCalled();
  });

  test('an unknown code opens the fallback sheet; cancel scans again', async () => {
    vi.spyOn(catalogReads, 'lookupGtin').mockImplementation(async () => err({ kind: 'not_found' }));
    read(CODE);
    const { user } = open();
    expect(await screen.findByText(t('food.scan.fallback.notFound'))).toBeTruthy();
    await user.click(await screen.findByRole('button', { name: t('food.scan.fallback.cancel') }));
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(t('food.scan.fallback.notFound'))).toBeNull();
  });

  test('a code being looked up is announced as a status', async () => {
    vi.spyOn(catalogReads, 'lookupGtin').mockImplementation(() => new Promise(() => undefined));
    read(CODE);
    open();
    await waitFor(() =>
      expect(screen.getAllByRole('status').map((node) => node.textContent)).toContain(t('food.scan.looking')),
    );
  });

  test('an unreadable code says so and is never looked up', async () => {
    const lookup = vi.spyOn(catalogReads, 'lookupGtin');
    read(BAD_CHECK_DIGIT);
    open();
    expect(await screen.findByText(t('food.scan.fallback.unreadable'))).toBeTruthy();
    expect(lookup).not.toHaveBeenCalled();
  });

  test('a refused camera shows its message, the two ways out and a retry', async () => {
    getUserMedia.mockRejectedValueOnce({ name: 'NotAllowedError' });
    const { user } = open();
    expect(await screen.findByText(t('camera.denied'))).toBeTruthy();
    expect(screen.getByRole('link', { name: t('food.scan.fallback.searchName') })).toBeTruthy();
    expect(screen.getByRole('link', { name: t('food.scan.fallback.enterLabel') })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('food.scan.again') }));
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText(t('camera.denied'))).toBeNull());
  });

  test('without a code reader the camera is not asked for', async () => {
    vi.stubGlobal('BarcodeDetector', undefined);
    vi.stubGlobal('WebAssembly', undefined);
    open();
    expect(await screen.findByText(t('camera.unsupported'))).toBeTruthy();
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  test('leaving the screen releases the camera', async () => {
    const view = open();
    await waitFor(() => expect(detect).toHaveBeenCalled());
    expect(stopTrack).not.toHaveBeenCalled();
    await view.user.click(screen.getByRole('link', { name: t('food.scan.fallback.enterLabel') }));
    await waitFor(() => expect(stopTrack).toHaveBeenCalled());
  });

  test('Task 904 the meal and date of the scan link reach the saved entry', async () => {
    vi.spyOn(catalogReads, 'lookupGtin').mockImplementation(async () => ok(PRODUCT));
    read(CODE);
    const food = fakeFood();
    const { user } = open('/mancare/2026-12-05', food);
    await user.click(await screen.findByRole('link', { name: t('food.scan.forMeal', { slot: 'Prânz' }) }));
    await user.type(await screen.findByRole('textbox', { name: t('food.form.portion') }), '150');
    expect(((await screen.findByRole('radio', { name: 'Prânz' })) as HTMLInputElement).checked).toBe(true);
    await user.click(screen.getByRole('button', { name: t('food.form.saveTo', { meal: 'Prânz' }) }));
    await waitFor(() => expect(food.entries.size).toBe(1));
    expect(food.calls.find((c) => c.name === 'saveFoodEntry')?.payload).toMatchObject({
      journalDate: '2026-12-05',
      mealSlotId: SLOT,
      catalogProductId: PRODUCT.id,
    });
  });
});

describe('SCR-071 leaving from the fallback sheet', () => {
  test('one system Back returns to the scan screen: the sheet leaves no history entry behind', async () => {
    vi.spyOn(catalogReads, 'lookupGtin').mockImplementation(async () => err({ kind: 'not_found' }));
    read(CODE);
    const { user } = renderApp({ route: '/mancare/scaneaza', width: 390, account: CLIENT, data: { food: fakeFood() } });
    const before = window.history.length;
    await user.click(await screen.findByRole('button', { name: t('food.scan.fallback.enterLabel') }));
    await waitFor(() => expect(window.location.pathname).toContain('/mancare/adauga'));
    expect(window.history.length).toBe(before + 1);
  });
});
