// Task 715 part C (D-729 catch-up for Tasks 708 and 745): the entry screen's copy and replace modes and its nutrient fields. The food data port is a fake whose methods answer
// "offline" unless a test supplies them; the sections below the day (macros, targets, water, fasting) then stay quiet.
import { t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { OP_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockOnline = true;
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = {
    push: jest.fn(),
    navigate: jest.fn(),
    setParams: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  };
  return {
    router,
    useRouter: () => router,
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: jest.fn(),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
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
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
const mockFood: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
// Every method of the port exists and answers offline until a test replaces it.
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodData: new Proxy({}, { get: (_target, name: string) => (mockFood[name] ??= jest.fn(mockOffline)) }),
}));

import { FoodEntryScreen } from '../../src/features/food/EntryScreen.tsx';
import { NUTRIENT_LABEL, AMOUNT_UNIT_KEY } from '../../src/features/food/shared.ts';
import { NUTRIENT_KEYS, NUTRIENT_UNIT } from '@reps/domain-food';

const ENTRY_ID = '77777777-7777-4777-8777-777777777777' as never;
const ENTRY_DAY = '2026-12-10' as CivilDate;
const entry = (over: Record<string, unknown> = {}) => ({
  id: ENTRY_ID,
  revision: 2,
  route: 'manual',
  foodName: 'Iaurt',
  journalDate: ENTRY_DAY,
  recordedAt: '2026-12-10T08:00:00.000Z',
  entryZone: 'Europe/Bucharest',
  deletedAt: null,
  copiedFrom: null,
  basis: 'per_100_g',
  labelEnergyValue: '80',
  energyUnit: 'kcal',
  energyValue: '120',
  preparationState: 'as_sold',
  portionQuantity: '150',
  portionMeasure: 'g',
  proteinPerBasis: '4',
  fatPerBasis: null,
  carbohydratePerBasis: '6',
  fibrePerBasis: null,
  sugarsPerBasis: null,
  saltPerBasis: null,
  saturatedFatPerBasis: null,
  cholesterolPerBasis: null,
  sodiumPerBasis: null,
  replacedBy: null,
  updatedAt: null,
  ...over,
});
const identity = () => fakeIdentity({ restoreSession: async () => ok(session) });
const open = (ui: React.ReactElement) => renderInSession(ui, identity());

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockFood)) mockFood[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  mockFood.getGoals = jest.fn(async () => ok([]));
  mockFood.getFoodEntry = jest.fn(async () => ok(entry()));
});

const day = '2026-12-10' as CivilDate;
const savedEntry = { ...entry(), journalDate: day };
const nutrientLabel = (key: (typeof NUTRIENT_KEYS)[number]) =>
  [t(NUTRIENT_LABEL[key]), t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[key]])].join(', ');

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockFood)) mockFood[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  mockFood.getFoodEntry = jest.fn(async () => ok(entry()));
  mockFood.saveFoodEntry = jest.fn(async () => ok(savedEntry));
});

describe('FoodEntryScreen copy mode', () => {
  it('prefills the form from the source and shows where it was copied from', async () => {
    await open(<FoodEntryScreen mode="label" date={day} source={{ kind: 'copy', id: ENTRY_ID }} />);
    expect(await screen.findByDisplayValue('Iaurt')).toBeTruthy();
    expect(screen.getByText(t('food.form.title.copy'))).toBeTruthy();
    expect(screen.getByText(/Copiat din/)).toBeTruthy();
  });
  it('saves a new entry linked to the source', async () => {
    await open(<FoodEntryScreen mode="label" date={day} source={{ kind: 'copy', id: ENTRY_ID }} />);
    await screen.findByDisplayValue('Iaurt');
    await fireEvent.press(screen.getByRole('button', { name: t('food.form.save') }));
    await waitFor(() =>
      expect(mockFood.saveFoodEntry).toHaveBeenCalledWith(
        expect.objectContaining({ copiedFrom: ENTRY_ID, foodName: 'Iaurt' }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('keeps the values but clears the link when the source was deleted, and says so', async () => {
    mockFood.getFoodEntry = jest.fn(async () => ok(entry({ deletedAt: '2026-12-11T00:00:00.000Z' })));
    await open(<FoodEntryScreen mode="label" date={day} source={{ kind: 'copy', id: ENTRY_ID }} />);
    expect(await screen.findByText(t('food.form.sourceDeleted'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('food.form.save') }));
    await waitFor(() => expect(mockFood.saveFoodEntry).toHaveBeenCalled());
    expect((mockFood.saveFoodEntry as jest.Mock).mock.calls[0]?.[0]).not.toHaveProperty('copiedFrom', ENTRY_ID);
  });
});

describe('FoodEntryScreen replace mode', () => {
  const energyOnly = () =>
    entry({ route: 'energy_only', basis: 'whole_portion', foodName: null, preparationState: null });
  it('names the energy-only entry it replaces and saves through the replace command with its revision', async () => {
    mockFood.getFoodEntry = jest.fn(async () => ok(energyOnly()));
    mockFood.replaceEnergyOnlyEntry = jest.fn(async () => ok({ replacement: savedEntry }));
    await open(<FoodEntryScreen mode="label" date={null} source={{ kind: 'replace', id: ENTRY_ID }} />);
    expect(await screen.findByText(/va înlocui/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(t('food.form.value')), '80');
    await fireEvent.press(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await fireEvent.press(screen.getByRole('radio', { name: t('food.basis.per100g') }));
    await fireEvent.changeText(screen.getByLabelText(t('food.form.portion')), '150');
    await fireEvent.press(screen.getByRole('button', { name: t('food.form.save') }));
    await waitFor(() =>
      expect(mockFood.replaceEnergyOnlyEntry).toHaveBeenCalledWith(
        expect.objectContaining({ entryId: ENTRY_ID, baseRevision: 2 }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    expect(mockFood.saveFoodEntry).not.toHaveBeenCalled();
  });
});

describe('FoodEntryScreen nutrient fields', () => {
  const fillBase = async () => {
    await fireEvent.changeText(await screen.findByLabelText(t('food.form.value')), '80');
    await fireEvent.press(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await fireEvent.press(screen.getByRole('radio', { name: t('food.basis.per100g') }));
    await fireEvent.changeText(screen.getByLabelText(t('food.form.portion')), '150');
  };
  it('shows a field for each nutrient with its unit', async () => {
    await open(<FoodEntryScreen mode="label" date={day} manual />);
    await screen.findByLabelText(t('food.form.value'));
    for (const key of NUTRIENT_KEYS) expect(screen.getByLabelText(nutrientLabel(key))).toBeTruthy();
  });
  it('sends the entered nutrient value and leaves an empty one unknown', async () => {
    await open(<FoodEntryScreen mode="label" date={day} manual />);
    await fillBase();
    await fireEvent.changeText(screen.getByLabelText(nutrientLabel('fibre')), '4,5');
    await fireEvent.press(screen.getByRole('button', { name: t('food.form.save') }));
    await waitFor(() => expect(mockFood.saveFoodEntry).toHaveBeenCalled());
    const sent = (mockFood.saveFoodEntry as jest.Mock).mock.calls[0]?.[0] as Record<string, unknown>;
    expect(JSON.stringify(sent)).toContain('4.5');
    expect(JSON.stringify(sent)).not.toMatch(/"sugars[A-Za-z]*":"0"/);
  });
  it('refuses a nutrient value that is not a number and sends nothing', async () => {
    await open(<FoodEntryScreen mode="label" date={day} manual />);
    await fillBase();
    await fireEvent.changeText(screen.getByLabelText(nutrientLabel('fibre')), 'mult');
    await fireEvent.press(screen.getByRole('button', { name: t('food.form.save') }));
    expect((await screen.findAllByText(t('food.nutrient.invalid'))).length).toBeGreaterThan(0);
    expect(mockFood.saveFoodEntry).not.toHaveBeenCalled();
  });
});
