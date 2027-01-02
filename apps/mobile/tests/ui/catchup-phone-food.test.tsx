// planning/test-gaps.md catch-up, phone food screens: an unknown meal slot (Task 231), the per-serving log button
// (Task 194), the catalog search (Task 251), meal and date through the search link (Task 904), verified-only and the badge
// (Task 270), and the failed day totals and the double water add (P1-21, P1-39).
import { setUuidSource } from '@reps/backend';
import { computePortionEnergy } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { tSlot } from '@reps/i18n/w4food';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '@reps/ui-native';
import { DAY, ENTRY_ID, SLOTS, deferred, foodDay, foodEntry, ports, resetFakes, state } from './catchup-food-mocks.ts';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockCatalog: Record<string, jest.Mock> = {};
const mockFavourites: Record<string, jest.Mock> = {};
const mockOff = new Set<string>();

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
jest.mock('@reps/domain-transfer', () => ({
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
    discardImportDraft: jest.fn(async () => undefined),
    discardSentImport: jest.fn(async () => undefined),
  },
  clearImportSession: jest.fn(),
}));
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
  catalogReads: new Proxy({}, { get: (_target, name: string) => mockCatalog[name] }),
  foodFavourites: new Proxy({}, { get: (_target, name: string) => mockFavourites[name] }),
}));
jest.mock('../../src/features/feature-constants.ts', () => {
  const actual = jest.requireActual('../../src/features/feature-constants.ts');
  const flags = {};
  for (const name of Object.keys(actual)) {
    Object.defineProperty(flags, name, { enumerable: true, get: () => (mockOff.has(name) ? false : actual[name]) });
  }
  return flags;
});

import { router } from 'expo-router';
import SearchRoute from '../../app/(app)/food/search.tsx';
import { CatalogSearchScreen } from '../../src/features/food/CatalogSearchScreen.tsx';
import { FoodDayScreen } from '../../src/features/food/DayScreen.tsx';
import { MacroTotals, NutrientTotals } from '../../src/features/food/DaySections.tsx';
import { FoodEntryDetailScreen } from '../../src/features/food/EntryDetailScreen.tsx';
import { loadedDays } from '../../src/features/food/loaded-days.ts';
import { PersonalFoodsScreen } from '../../src/features/food/PersonalFoodsScreen.tsx';
import { WaterSection } from '../../src/features/food/WaterSection.tsx';

let seq = 0;
setUuidSource(() => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`);

const food = ports.foodData;
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(await button(name));
const type = async (label: string | RegExp, value: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), value);
/** The drawn food row opens its servings. */
const openRow = () => press(/^Fulgi, /);
const sentTo = (mock: jest.Mock | undefined, n = 0) => mock?.mock.calls[n]?.[0] as Record<string, unknown>;
const opIds = (mock: jest.Mock | undefined) =>
  (mock?.mock.calls ?? []).map((call) => (call[1] as { operationId: string }).operationId);

beforeEach(() => {
  resetFakes();
  mockOff.clear();
  loadedDays.clear();
  for (const store of [mockCatalog, mockFavourites])
    for (const key of Object.keys(store)) Reflect.deleteProperty(store, key);
  mockCatalog.searchCatalog = jest.fn(async () => ok([]));
  mockFavourites.listFavourites = jest.fn(async () => ok([]));
  food.getGoals = jest.fn(async () => ok([]));
  food.getFoodDay = jest.fn(async () => ok(foodDay([])));
  food.getNutrientTargets = jest.fn(async () => ok([]));
  food.getWaterDay = jest.fn(async () => ok({ date: DAY, entries: [], totalMl: 0 }));
  food.saveFoodEntry = jest.fn(async () => ok(foodEntry()));
  ports.foodMealSlots.listMealSlots = jest.fn(async () => ok(SLOTS));
});

describe('a meal the entry no longer finds (Task 231)', () => {
  const gone = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

  it('says the refusal, sends nothing and reads the meals again', async () => {
    food.getFoodEntry = jest.fn(async () => ok(foodEntry({ mealSlotId: gone })));
    food.reviseFoodEntry = jest.fn(async () => ok(foodEntry()));
    await open(<FoodEntryDetailScreen entryId={ENTRY_ID as never} />);
    await button(tSlot('food.meals.slotSave'));
    const reads = ports.foodMealSlots.listMealSlots?.mock.calls.length ?? 0;
    await press(tSlot('food.meals.slotSave'));
    expect(await screen.findByText(tSlot('food.meals.slotUnknown'))).toBeTruthy();
    expect(food.reviseFoodEntry).not.toHaveBeenCalled();
    await waitFor(() => expect(ports.foodMealSlots.listMealSlots?.mock.calls.length).toBeGreaterThan(reads));
  });
});

describe('the log button of a serving (Task 194)', () => {
  const oats = { id: 'p1', name: 'Fulgi', basis: 'per_100_g', energyUnit: 'kcal', energyValue: '370' };
  const bowl = { id: 'abababab-abab-4bab-8bab-abababababab', foodId: 'p1', name: 'Bol', grams: '40' };
  const logName = t('a11y.itemAction', { action: t('food.form.save'), item: 'Fulgi, Bol' });
  const retryName = t('a11y.itemAction', { action: t('action.retry'), item: 'Fulgi, Bol' });

  beforeEach(() => {
    ports.foodPersonalFoods.listPersonalFoods = jest.fn(async () => ok([oats]));
    ports.foodServings.listServings = jest.fn(async () => ok([bowl]));
  });

  it('logs the serving grams as the portion, so the energy equals typing them', async () => {
    await open(<PersonalFoodsScreen />);
    await openRow();
    await press(logName);
    expect(await screen.findByText(t('food.saved'))).toBeTruthy();
    const input = sentTo(food.saveFoodEntry);
    expect(input).toMatchObject({ basis: 'per_100_g', labelEnergyValue: '370', portionQuantity: '40' });
    expect(
      computePortionEnergy({
        labelEnergyValue: input.labelEnergyValue as never,
        basis: input.basis as never,
        portionQuantity: input.portionQuantity as never,
      }),
    ).toEqual({ ok: true, value: '148' });
  });
  it('sends once for a double press', async () => {
    const answer = deferred<unknown>();
    food.saveFoodEntry = jest.fn(() => answer.promise);
    await open(<PersonalFoodsScreen />);
    await openRow();
    await press(logName);
    await press(logName);
    expect(food.saveFoodEntry).toHaveBeenCalledTimes(1);
    await act(async () => answer.resolve(ok(foodEntry())));
  });
  it('retries an unconfirmed log with the same id and entry', async () => {
    food.saveFoodEntry = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok(foodEntry()));
    await open(<PersonalFoodsScreen />);
    await openRow();
    await press(logName);
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    await press(retryName);
    expect(await screen.findByText(t('food.saved'))).toBeTruthy();
    const [first, second] = opIds(food.saveFoodEntry);
    expect(second).toBe(first);
    expect(sentTo(food.saveFoodEntry, 1)).toEqual(sentTo(food.saveFoodEntry, 0));
  });
  it('sends nothing offline', async () => {
    state.online = false;
    await open(<PersonalFoodsScreen />);
    await openRow();
    await press(logName);
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(food.saveFoodEntry).not.toHaveBeenCalled();
  });
  it('is absent while F-030 is off', async () => {
    mockOff.add('FEATURE_F_030');
    await open(<PersonalFoodsScreen />);
    expect(await screen.findByText('Fulgi')).toBeTruthy();
    expect(screen.queryByRole('button', { name: logName })).toBeNull();
  });
});

const product = (over: Record<string, unknown> = {}) => ({
  id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  name: 'Iaurt grecesc',
  brand: 'Ferma',
  source: 'open_food_facts',
  energyKcalPer100g: '97.5',
  proteinPer100g: '9',
  fatPer100g: '5',
  carbohydratePer100g: '4',
  nutriscoreGrade: null,
  verification: 'unverified',
  ...over,
});
const searchFor = async (query: string) => {
  await type(t('food.catalog.search.label'), query);
  await press(t('food.catalog.search.submit'));
};
const searchScreen = () => open(<CatalogSearchScreen date={DAY as never} mealSlotId={null} />);

describe('the catalog search screen (Task 251)', () => {
  it('refuses a short query and searches nothing', async () => {
    await searchScreen();
    await searchFor('a');
    expect(await screen.findByText(t('food.catalog.search.short'))).toBeTruthy();
    expect(mockCatalog.searchCatalog).not.toHaveBeenCalled();
  });
  it('shows loading, then says there is no result', async () => {
    const answer = deferred<unknown>();
    mockCatalog.searchCatalog = jest.fn(() => answer.promise);
    await searchScreen();
    await searchFor('iaurt');
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
    await act(async () => answer.resolve(ok([])));
    expect(screen.getByText(t('food.catalog.search.none'))).toBeTruthy();
  });
  it('shows a failed search with a retry that searches again', async () => {
    mockCatalog.searchCatalog = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'invalid' }))
      .mockResolvedValue(ok([product()]));
    await searchScreen();
    await searchFor('iaurt');
    await press(t('action.retry'));
    expect(await button(/^Iaurt grecesc/)).toBeTruthy();
  });
  it.each([
    ['open_food_facts', 1],
    ['usda_fdc', 1],
    ['curated', 1],
  ])('shows the attribution for a %s result %s time', async (source, times) => {
    mockCatalog.searchCatalog = jest.fn(async () => ok([product({ source })]));
    await searchScreen();
    await searchFor('iaurt');
    await button(/^Iaurt grecesc/);
    expect(screen.queryAllByText(t('food.catalog.attribution'))).toHaveLength(times);
  });
  it('fills the label form from the chosen product and drops its macros on another basis', async () => {
    mockCatalog.searchCatalog = jest.fn(async () => ok([product()]));
    await searchScreen();
    await searchFor('iaurt');
    await press(/^Iaurt grecesc/);
    expect(await screen.findByLabelText(t('food.form.name'))).toHaveProp('value', 'Iaurt grecesc');
    expect(screen.getByLabelText(t('food.form.value'))).toHaveProp('value', '97,5');
    expect(screen.getByRole('radio', { name: t('food.basis.per100g') })).toBeChecked();
    expect(food.saveFoodEntry).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('radio', { name: t('food.basis.per100ml') }));
    await type(t('food.form.portion'), '150');
    await press(t('food.form.save'));
    await waitFor(() => expect(food.saveFoodEntry).toHaveBeenCalledTimes(1));
    const input = sentTo(food.saveFoodEntry);
    expect(input).toMatchObject({ basis: 'per_100_ml', portionQuantity: '150' });
    expect(input).not.toHaveProperty('proteinPerBasis');
    expect(input).not.toHaveProperty('fatPerBasis');
    expect(input).not.toHaveProperty('carbohydratePerBasis');
  });
  it.each(['FEATURE_F_005', 'FEATURE_F_014'])('redirects to the day while %s is off', async (name) => {
    mockOff.add(name);
    state.params = {};
    await open(<SearchRoute />);
    expect(await screen.findByText('redirect:/food')).toBeTruthy();
  });
});

describe('meal and date through the search link (Task 904)', () => {
  it('offers manual and energy-only logging from the day hub', async () => {
    state.params = { date: DAY };
    await open(<SearchRoute />);
    await press(t('food.scan.fallback.enterLabel'));
    expect(router.push).toHaveBeenCalledWith(
      expect.objectContaining({ params: expect.objectContaining({ date: DAY }) }),
    );
    await press(t('food.add.energyOnly'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/food/energy', params: { date: DAY } });
  });
  it('carries them from the meal block into the saved entry', async () => {
    const [breakfast] = SLOTS as [(typeof SLOTS)[number]];
    mockCatalog.searchCatalog = jest.fn(async () => ok([product()]));
    const view = await open(<FoodDayScreen date={DAY as never} onDate={jest.fn()} />);
    await press(tSlot('food.entry.slot.add', { slot: breakfast.label }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/food/search',
      params: { date: DAY, meal: breakfast.id },
    });
    await view.unmount();
    state.params = { date: DAY, meal: breakfast.id };
    await open(<SearchRoute />);
    await searchFor('iaurt');
    await press(/^Iaurt grecesc/);
    await type(t('food.form.portion'), '150');
    await press(t('food.form.saveTo', { meal: breakfast.label }));
    await waitFor(() => expect(food.saveFoodEntry).toHaveBeenCalledTimes(1));
    expect(sentTo(food.saveFoodEntry)).toMatchObject({ journalDate: DAY, mealSlotId: breakfast.id });
  });
});

describe('verified products (Task 270)', () => {
  const checked = product({ id: 'e1', name: 'Lapte bun', verification: 'verified' });
  const unchecked = product({ id: 'e2', name: 'Lapte simplu' });
  const verifiedOnly = () => screen.getByRole('button', { name: t('food.catalog.verifiedOnly') });

  it('badges only the verified result and asks again with the filter', async () => {
    mockCatalog.searchCatalog = jest.fn(async () => ok([checked, unchecked]));
    await searchScreen();
    await searchFor('lapte');
    const badge = new RegExp(`· ${t('food.catalog.verified')}( ·|$)`);
    expect(await button(/^Lapte simplu/)).toBeTruthy();
    expect(screen.queryAllByRole('button', { name: badge })).toHaveLength(1);
    expect(screen.getByRole('button', { name: badge })).toBe(screen.getByRole('button', { name: /^Lapte bun/ }));
    await fireEvent.press(verifiedOnly());
    await waitFor(() => expect(mockCatalog.searchCatalog).toHaveBeenLastCalledWith('lapte', true));
  });
  it('lists only verified favourites while the filter is on', async () => {
    mockFavourites.listFavourites = jest.fn(async () =>
      ok([
        { catalogProductId: checked.id, product: checked },
        { catalogProductId: unchecked.id, product: unchecked },
      ]),
    );
    await searchScreen();
    await fireEvent.press(await screen.findByRole('button', { name: tFoodMarks('food.favourite.only') }));
    expect(await button(/^Lapte simplu/)).toBeTruthy();
    await fireEvent.press(verifiedOnly());
    expect(screen.queryByRole('button', { name: /^Lapte simplu/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Lapte bun/ })).toBeTruthy();
  });
});

describe('a failed day totals read (P1-21)', () => {
  const date = DAY as never;
  const totals = { journalDate: DAY, lines: [{ unit: 'kcal', totalUnrounded: '500', entryCount: 2 }] } as never;
  const macros = {
    journalDate: DAY,
    lines: [{ macro: 'protein', total: '50', entriesWithValue: 2, entriesWithout: 0 }],
  };
  const nutrients = {
    journalDate: DAY,
    lines: [{ nutrient: 'fibre', total: '5', entriesWithValue: 1, entriesWithout: 0 }],
  };

  it.each([
    [
      'macro',
      'getDayMacros',
      macros,
      t('food.day.macros.section'),
      (reloadKey: number) => <MacroTotals date={date} accountId={ACCOUNT_ID} reloadKey={reloadKey} totals={totals} />,
    ],
    [
      'nutrient',
      'getDayNutrients',
      nutrients,
      t('food.nutrient.section'),
      (reloadKey: number) => <NutrientTotals date={date} accountId={ACCOUNT_ID} reloadKey={reloadKey} />,
    ],
  ] as const)('drops the old %s totals, shows Retry and reads again', async (_name, read, value, heading, ui) => {
    food[read] = jest
      .fn()
      .mockResolvedValueOnce(ok(value))
      .mockResolvedValueOnce(err({ kind: 'invalid' }))
      .mockResolvedValue(ok(value));
    const view = await render(<ThemeProvider>{ui(0)}</ThemeProvider>);
    expect(await screen.findByText(heading)).toBeTruthy();
    await view.rerender(<ThemeProvider>{ui(1)}</ThemeProvider>);
    expect(await button(t('action.retry'))).toBeTruthy();
    expect(screen.queryByText(heading)).toBeNull();
    await press(t('action.retry'));
    expect(await screen.findByText(heading)).toBeTruthy();
  });
});

describe('a typed water amount added twice (P1-39)', () => {
  it('stores one entry', async () => {
    const answer = deferred<unknown>();
    food.saveWaterEntry = jest.fn(() => answer.promise);
    await open(<WaterSection date={DAY as never} accountId={ACCOUNT_ID} onChanged={jest.fn()} />);
    await type(t('food.water.amount'), '330');
    await press(t('food.water.add'));
    await press(t('food.water.add'));
    expect(food.saveWaterEntry).toHaveBeenCalledTimes(1);
    expect(sentTo(food.saveWaterEntry)).toMatchObject({ amountMl: 330 });
    await act(async () => answer.resolve(ok({})));
  });
});
