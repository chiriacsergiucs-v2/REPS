// planning/test-gaps.md "Task 259" and "Task 261", mobile halves: the favourite star and filter in the catalog search,
// and the values of the comparison of two foods.
import { setUuidSource } from '@reps/backend';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import { ports, resetFakes, state } from './catchup-food-mocks.ts';
import { err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockCatalog: Record<string, jest.Mock> = {};
const mockFavourites: Record<string, jest.Mock> = {};
let mockFontScale = 1;

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 800, scale: 2, fontScale: mockFontScale }),
}));
jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
jest.mock('../../src/platform/network.ts', () => {
  const { state } = jest.requireActual('./catchup-food-mocks.ts');
  return { useOnline: () => state.online, isOnline: () => state.online };
});
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
  catalogReads: new Proxy({}, { get: (_target, name: string) => mockCatalog[name] }),
  foodFavourites: new Proxy({}, { get: (_target, name: string) => mockFavourites[name] }),
}));

import { CatalogSearchScreen } from '../../src/features/food/CatalogSearchScreen.tsx';
import { CompareScreen } from '../../src/features/food/CompareScreen.tsx';

let seq = 0;
setUuidSource(() => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`);

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));
const product = (id: string, name: string) => ({
  id,
  name,
  brand: null,
  source: 'manual',
  verification: 'unverified',
  category: null,
  basis: 'per_100_g',
  energyKcalPer100g: '60',
  proteinPer100g: '3.5',
  fatPer100g: null,
  carbohydratePer100g: '0',
});
const milk = product('e1', 'Lapte bun');
const add = tFoodMarks('food.favourite.add', { name: milk.name });
const remove = tFoodMarks('food.favourite.remove', { name: milk.name });
const operationIds = () =>
  (mockFavourites.setFavourite?.mock.calls ?? []).map((call) => (call[1] as { operationId: string }).operationId);

beforeEach(() => {
  resetFakes();
  mockFontScale = 1;
  for (const store of [mockCatalog, mockFavourites])
    for (const key of Object.keys(store)) Reflect.deleteProperty(store, key);
  mockCatalog.searchCatalog = jest.fn(async () => ok([milk]));
  mockFavourites.listFavourites = jest.fn(async () => ok([]));
  mockFavourites.setFavourite = jest.fn(async (input: { on: boolean }) => ok({ on: input.on }));
});

const search = async () => {
  await open(<CatalogSearchScreen date={null} mealSlotId={null} />);
  await fireEvent.changeText(await screen.findByLabelText(t('food.catalog.search.label')), 'lapte');
  await press(t('food.catalog.search.submit'));
  await screen.findByRole('button', { name: add });
};

describe('the favourite star in the catalog search (Task 259)', () => {
  it('marks and unmarks the product', async () => {
    await search();
    await press(add);
    await press(remove);
    expect(await screen.findByRole('button', { name: add })).toBeTruthy();
    expect(mockFavourites.setFavourite?.mock.calls.map((call) => call[0])).toEqual([
      { reference: { catalogProductId: 'e1' }, on: true },
      { reference: { catalogProductId: 'e1' }, on: false },
    ]);
  });

  it('keeps the stored state offline, says why and sends nothing', async () => {
    state.online = false;
    await search();
    await press(add);
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(screen.getByRole('button', { name: add })).toBeTruthy();
    expect(mockFavourites.setFavourite).not.toHaveBeenCalled();
  });

  it('retries an unconfirmed mark with the same operation id', async () => {
    mockFavourites.setFavourite = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok({ on: true }));
    await search();
    await press(add);
    await waitFor(() => expect(mockFavourites.setFavourite).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: add })).toBeTruthy();
    await press(add);
    expect(await screen.findByRole('button', { name: remove })).toBeTruthy();
    expect(operationIds()[1]).toBe(operationIds()[0]);
  });

  it('an unmarked favourite leaves the filtered list, and a deleted own food is not listed', async () => {
    mockFavourites.listFavourites = jest.fn(async () =>
      ok([
        { catalogProductId: milk.id, product: milk },
        { catalogProductId: null, personalFoodId: 'gone', product: null },
      ]),
    );
    await open(<CatalogSearchScreen date={null} mealSlotId={null} />);
    await fireEvent.press(await screen.findByRole('checkbox', { name: tFoodMarks('food.favourite.only') }));
    await press(remove);
    expect(await screen.findByText(tFoodMarks('food.favourite.none'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: /gone/ })).toBeNull();
  });
});

describe('the values of the comparison (Task 261)', () => {
  const own = (id: string, name: string, basis = 'per_100_g') => ({
    id,
    name,
    basis,
    energyValue: '100',
    energyUnit: 'kcal',
    proteinPerBasis: '4.5',
    fatPerBasis: null,
    carbohydratePerBasis: '0',
  });
  beforeEach(() => {
    ports.foodPersonalFoods.listPersonalFoods = jest.fn(async () =>
      ok([own('p1', 'Iaurt'), own('p2', 'Kefir'), own('p3', 'Suc', 'per_100_ml')]),
    );
  });
  const pickBoth = async () => {
    await open(<CompareScreen />);
    await press(tFoodMarks('food.compare.chooseFirst'));
    await press('Iaurt');
    await press(tFoodMarks('food.compare.chooseSecond'));
    await press('Kefir');
  };

  it('credits the source once a catalog food is compared', async () => {
    await open(<CompareScreen />);
    await press(tFoodMarks('food.compare.chooseFirst'));
    await fireEvent.changeText(screen.getByLabelText(t('food.catalog.search.label')), 'lapte');
    await press(t('food.catalog.search.submit'));
    await fireEvent.press((await screen.findAllByText(/Lapte bun/))[0] as never);
    await press(tFoodMarks('food.compare.chooseSecond'));
    await press('Kefir');
    expect(screen.getByText(t('food.catalog.attribution'))).toBeTruthy();
  });

  it('offers only own foods given per 100 g', async () => {
    await open(<CompareScreen />);
    await press(tFoodMarks('food.compare.chooseFirst'));
    expect(await screen.findByRole('button', { name: 'Iaurt' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Suc' })).toBeNull();
  });

  it('reads each row as one sentence, with an unknown value said as unknown and zero as zero', async () => {
    await pickBoth();
    const grams = (amount: string) => tFoodMarks('food.compare.grams', { amount });
    const row = (label: Parameters<typeof tFoodMarks>[0], value: string) =>
      [tFoodMarks(label), `Iaurt ${value}`, `Kefir ${value}`].join(', ');
    expect(screen.getByLabelText(row('food.compare.protein', grams('4,5')))).toBeTruthy();
    expect(screen.getByLabelText(row('food.compare.carbs', grams('0')))).toBeTruthy();
    expect(screen.getByLabelText(row('food.compare.fat', t('nutrient.unknown')))).toBeTruthy();
  });

  it('names the food beside each value at large text', async () => {
    mockFontScale = 2;
    await pickBoth();
    const protein = tFoodMarks('food.compare.grams', { amount: '4,5' });
    expect(screen.getByText(`Iaurt: ${protein}`)).toBeTruthy();
    expect(screen.getByText(`Kefir: ${protein}`)).toBeTruthy();
  });

  it('Android Back in the picker closes the picker only', async () => {
    const listen = jest.spyOn(BackHandler, 'addEventListener');
    await open(<CompareScreen />);
    await press(tFoodMarks('food.compare.chooseFirst'));
    const onBack = listen.mock.calls.at(-1)?.[1] as () => boolean;
    let handled = false;
    await act(async () => {
      handled = onBack();
    });
    expect(handled).toBe(true);
    expect(screen.getByText(tFoodMarks('food.compare.hint'))).toBeTruthy();
    listen.mockRestore();
  });
});
