// Shared set-up of the run-*.test.tsx suites (recipes, plan, grocery, cooking, trends screens). Imported first by each of
// them, so its `jest.mock` calls are registered before a screen is loaded. Data ports not supplied by a test answer
// "offline". Any console error or warning (a React duplicate key, an act() warning) fails the test. Not a test file.
import { setUuidSource } from '@reps/backend';
import { t } from '@reps/i18n';
import { civilDateAt, deviceZone, isoWeekday, type Instant } from '@reps/shared/time';
import { fireEvent, screen } from '@testing-library/react-native';
import { ports, resetFakes } from './catchup-food-mocks.ts';
import { mockPorts } from './run-ports.ts';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

export { mockPorts };

jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
jest.mock('../../src/platform/network.ts', () => {
  const { state } = jest.requireActual('./catchup-food-mocks.ts');
  return { useOnline: () => state.online, isOnline: () => state.online };
});
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: jest.fn(() => '22222222-2222-4222-8222-222222222222'),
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
jest.mock('@reps/domain-food', () => {
  const base = jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food'));
  const extra = jest.requireActual('./run-ports.ts').fakes();
  return { ...base, ...extra };
});

let seq = 0;
setUuidSource(() => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`);

let logged: string[] = [];
beforeEach(() => {
  resetFakes();
  for (const store of Object.values(mockPorts))
    for (const key of Object.keys(store)) Reflect.deleteProperty(store, key);
  logged = [];
  for (const level of ['error', 'warn'] as const) {
    jest.spyOn(console, level).mockImplementation((...args: unknown[]) => void logged.push(args.map(String).join(' ')));
  }
});
afterEach(() => {
  expect(logged).toEqual([]);
  jest.restoreAllMocks();
});

export const open = (ui: React.ReactElement) =>
  renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
export const retry = async () => fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
export const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));
/** The operation id a command was sent with on its nth call. */
export const opId = (send: jest.Mock | undefined, n: number): string =>
  (send?.mock.calls[n] as [unknown, { operationId: string }])[1].operationId;

export const TODAY = civilDateAt(new Date().toISOString() as Instant, deviceZone());
export const WEEKDAY = isoWeekday(TODAY);
export const RID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
export const RID2 = 'cdcdcdcd-cdcd-4cdc-8cdc-cdcdcdcdcdcd';
export const FID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

export const recipe = (over: Record<string, unknown> = {}) => ({
  id: RID,
  clientId: ACCOUNT_ID,
  name: 'Terci',
  batchWeightGrams: '500',
  ingredients: [{ foodId: FID, grams: '100' }],
  sourceUrl: null,
  cookMinutes: null,
  costLevel: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: null,
  revision: 3,
  ...over,
});
export const oats = {
  id: FID,
  name: 'Fulgi',
  basis: 'per_100_g',
  energyUnit: 'kcal',
  energyValue: '370',
  proteinPerBasis: '13',
  fatPerBasis: '7',
  carbohydratePerBasis: '60',
  code: null,
};
export const nutrition = {
  portions: 2,
  energyUnit: 'kcal',
  energy: '185',
  protein: '6.5',
  fat: '3.5',
  carbohydrate: '30',
};

/** The recipe reads every recipe screen makes, answering. */
export function recipeReads(list: unknown[] = [recipe()]): void {
  mockPorts.foodRecipes.listRecipes = jest.fn(async () => ok(list));
  mockPorts.foodRecipes.listSummaries = jest.fn(async () =>
    ok([{ recipeId: RID, energyUnit: 'kcal', energy: '185', per: 'portion' }]),
  );
  mockPorts.foodRecipes.getNutrition = jest.fn(async () => ok(nutrition));
  mockPorts.foodRecipes.getPer100g = jest.fn(async () => ok(null));
  mockPorts.foodRecipes.listIngredientNames = jest.fn(async () => ok([{ id: FID, name: 'Fulgi' }]));
  ports.foodPersonalFoods.listPersonalFoods = jest.fn(async () => ok([oats]));
}
