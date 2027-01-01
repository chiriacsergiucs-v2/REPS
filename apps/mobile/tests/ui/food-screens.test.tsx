// Task 715 part C (D-729 catch-up for Tasks 708 and 745): the food goals, entry detail and repeat screens. The food data port is a fake whose methods answer
// "offline" unless a test supplies them; the sections below the day (macros, targets, water, fasting) then stay quiet.
import { t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { pickDate } from './date-picker.ts';
import { OP_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockOnline = true;
jest.mock('expo-router', () => {
  const router = {
    push: jest.fn(),
    navigate: jest.fn(),
    setParams: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  };
  const { useEffect } = jest.requireActual('react');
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

import { router as mockRouter } from 'expo-router';
import { FoodEntryScreen } from '../../src/features/food/EntryScreen.tsx';
import { GoalsScreen } from '../../src/features/food/GoalsScreen.tsx';
import { FoodEntryDetailScreen } from '../../src/features/food/EntryDetailScreen.tsx';
import { RepeatEntryScreen } from '../../src/features/food/RepeatEntryScreen.tsx';
import { commandMessage } from '../../src/features/food/shared.ts';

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

describe('GoalsScreen', () => {
  const fill = async (energy: string) => {
    await fireEvent.changeText(await screen.findByLabelText(t('food.goals.energy')), energy);
    await fireEvent.press(screen.getByRole('radio', { name: t('food.unit.kcal') }));
  };
  it('says there is no goal yet', async () => {
    await open(<GoalsScreen />);
    expect(await screen.findByText(t('food.goals.none'))).toBeTruthy();
  });
  it('shows the current own goal', async () => {
    mockFood.getGoals = jest.fn(async () =>
      ok([
        {
          id: 'g1',
          clientId: 'c1',
          setBy: 'c1',
          effectiveFrom: '2020-01-01',
          energy: { value: '2000', unit: 'kcal' },
          proteinG: null,
          fatG: null,
          carbohydrateG: null,
          revision: 1,
        },
      ]),
    );
    await open(<GoalsScreen />);
    expect(await screen.findByText(/Obiectivul tău/)).toBeTruthy();
  });
  it('refuses an invalid goal without calling the backend', async () => {
    await open(<GoalsScreen />);
    await fill('0');
    await fireEvent.press(screen.getByRole('button', { name: t('food.goals.save') }));
    expect(await screen.findByText(t('food.goals.invalid'))).toBeTruthy();
    expect(mockFood.saveGoal).toBeUndefined();
  });
  it('saves a valid goal with the entered energy and unit', async () => {
    mockFood.saveGoal = jest.fn(async () => ok({}));
    await open(<GoalsScreen />);
    await fill('2000');
    await fireEvent.press(screen.getByRole('button', { name: t('food.goals.save') }));
    await waitFor(() =>
      expect(mockFood.saveGoal).toHaveBeenCalledWith(
        expect.objectContaining({ energy: { value: '2000', unit: 'kcal' } }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    expect(await screen.findByText(t('food.goals.saved'))).toBeTruthy();
  });
  it('saves the start date picked in the native date picker (Question 763)', async () => {
    mockFood.saveGoal = jest.fn(async () => ok({}));
    await open(<GoalsScreen />);
    await fill('2000');
    await pickDate(t('food.goals.from'), '2027-01-04');
    await fireEvent.press(screen.getByRole('button', { name: t('food.goals.save') }));
    await waitFor(() =>
      expect(mockFood.saveGoal).toHaveBeenCalledWith(
        expect.objectContaining({ effectiveFrom: '2027-01-04' }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('does not save while offline', async () => {
    mockOnline = false;
    mockFood.saveGoal = jest.fn(async () => ok({}));
    await open(<GoalsScreen />);
    await fill('2000');
    await fireEvent.press(screen.getByRole('button', { name: t('food.goals.save') }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(mockFood.saveGoal).not.toHaveBeenCalled();
  });
  it('shows the typed message of a failed save', async () => {
    mockFood.saveGoal = jest.fn(async () => err({ kind: 'unconfirmed' }));
    await open(<GoalsScreen />);
    await fill('2000');
    await fireEvent.press(screen.getByRole('button', { name: t('food.goals.save') }));
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
  });
});

describe('FoodEntryDetailScreen', () => {
  it('shows the entry, its label value, portion and unknown nutrients as unknown', async () => {
    await open(<FoodEntryDetailScreen entryId={ENTRY_ID} />);
    expect(await screen.findByText('Iaurt')).toBeTruthy();
    expect(screen.getByLabelText(new RegExp(t('food.detail.portion')))).toBeTruthy();
    expect(screen.getByLabelText(`${t('nutrient.fat')}: ${t('nutrient.unknown')}`)).toBeTruthy();
  });
  it('shows the typed not-found state', async () => {
    mockFood.getFoodEntry = jest.fn(async () => err({ kind: 'not_found' }));
    await open(<FoodEntryDetailScreen entryId={ENTRY_ID} />);
    expect(await screen.findByText(t('food.detail.missing'))).toBeTruthy();
  });
  it('says the entry was not loaded before when offline', async () => {
    mockFood.getFoodEntry = jest.fn(async () => err({ kind: 'offline' }));
    await open(<FoodEntryDetailScreen entryId={ENTRY_ID} />);
    expect(await screen.findByText(t('food.day.offlineNotLoaded'))).toBeTruthy();
  });
  it('opens edit, copy and repeat', async () => {
    await open(<FoodEntryDetailScreen entryId={ENTRY_ID} />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.edit') }));
    await fireEvent.press(screen.getByRole('button', { name: t('food.entry.copy') }));
    await fireEvent.press(screen.getByRole('button', { name: t('food.repeat.action') }));
    expect(mockRouter.push).toHaveBeenCalledTimes(3);
  });
  it('offers replace only for an energy-only entry', async () => {
    await open(<FoodEntryDetailScreen entryId={ENTRY_ID} />);
    await screen.findByText('Iaurt');
    expect(screen.queryByRole('button', { name: t('food.detail.replace') })).toBeNull();
  });
  it('offers replace for an energy-only entry', async () => {
    mockFood.getFoodEntry = jest.fn(async () => ok(entry({ route: 'energy_only', basis: 'whole_portion' })));
    await open(<FoodEntryDetailScreen entryId={ENTRY_ID} />);
    await fireEvent.press(await screen.findByRole('button', { name: t('food.detail.replace') }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });
  it('shows a deleted entry with an undo that restores it', async () => {
    mockFood.getFoodEntry = jest.fn(async () => ok(entry({ deletedAt: '2026-12-11T08:00:00.000Z' })));
    mockFood.undoDeleteFoodEntry = jest.fn(async () => ok(entry()));
    await open(<FoodEntryDetailScreen entryId={ENTRY_ID} />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.undoDelete') }));
    await waitFor(() =>
      expect(mockFood.undoDeleteFoodEntry).toHaveBeenCalledWith(
        { entryId: ENTRY_ID, baseRevision: 2 },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    expect(await screen.findByRole('button', { name: t('action.edit') })).toBeTruthy();
  });
  it('asks before deleting and shows the typed error of a failed delete', async () => {
    mockFood.deleteFoodEntry = jest.fn(async () => err({ kind: 'unconfirmed' }));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await open(<FoodEntryDetailScreen entryId={ENTRY_ID} />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.delete') }));
    expect(mockFood.deleteFoodEntry).not.toHaveBeenCalled();
    alert.mock.calls[0]?.[2]?.find((b) => b.style === 'destructive')?.onPress?.();
    expect(await screen.findByText(t(commandMessage({ kind: 'unconfirmed' })))).toBeTruthy();
  });
});

describe('RepeatEntryScreen', () => {
  const addDate = async (date: string) => {
    await pickDate(t('food.repeat.date'), date);
    await fireEvent.press(screen.getByRole('button', { name: t('food.repeat.add') }));
  };
  it('asks for a date before adding, and refuses the entry day and a duplicate', async () => {
    await open(<RepeatEntryScreen entryId={ENTRY_ID} />);
    const add = await screen.findByRole('button', { name: t('food.repeat.add') });
    await waitFor(() => expect(add).toBeEnabled());
    await fireEvent.press(add);
    expect(await screen.findByText(t('food.repeat.pickDate'))).toBeTruthy();
    await addDate(ENTRY_DAY);
    expect(await screen.findByText(t('food.repeat.sameDay'))).toBeTruthy();
    await addDate('2026-12-11');
    await addDate('2026-12-11');
    expect(await screen.findByText(t('food.repeat.duplicate'))).toBeTruthy();
  });
  it('repeats the entry on the chosen days with one command', async () => {
    mockFood.repeatFoodEntry = jest.fn(async () => ok([{}, {}]));
    await open(<RepeatEntryScreen entryId={ENTRY_ID} />);
    await addDate('2026-12-11');
    await addDate('2026-12-12');
    await fireEvent.press(screen.getByRole('button', { name: t('food.repeat.confirm') }));
    await waitFor(() =>
      expect(mockFood.repeatFoodEntry).toHaveBeenCalledWith(
        { sourceId: ENTRY_ID, dates: ['2026-12-11', '2026-12-12'] },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    expect(await screen.findByText(t('food.repeat.savedMany', { n: '2' }))).toBeTruthy();
  });
  it('does not send while offline', async () => {
    mockOnline = false;
    mockFood.repeatFoodEntry = jest.fn(async () => ok([]));
    await open(<RepeatEntryScreen entryId={ENTRY_ID} />);
    await addDate('2026-12-11');
    await fireEvent.press(screen.getByRole('button', { name: t('food.repeat.confirm') }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(mockFood.repeatFoodEntry).not.toHaveBeenCalled();
  });
  it('offers a retry after an unconfirmed answer', async () => {
    mockFood.repeatFoodEntry = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok([{}]));
    await open(<RepeatEntryScreen entryId={ENTRY_ID} />);
    await addDate('2026-12-11');
    await fireEvent.press(screen.getByRole('button', { name: t('food.repeat.confirm') }));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(t('food.repeat.savedOne'))).toBeTruthy();
  });
  it('shows the not-found screen for a missing entry', async () => {
    mockFood.getFoodEntry = jest.fn(async () => err({ kind: 'not_found' }));
    await open(<RepeatEntryScreen entryId={ENTRY_ID} />);
    expect(await screen.findByText(t('food.detail.missing'))).toBeTruthy();
  });
});

describe('FoodEntryScreen', () => {
  const day = '2026-12-10' as CivilDate;
  const savedEntry = { ...entry(), journalDate: day };
  it('refuses to save an empty label form, shows the field problems and sends nothing', async () => {
    mockFood.saveFoodEntry = jest.fn(async () => ok(savedEntry));
    await open(<FoodEntryScreen mode="label" date={day} manual />);
    await fireEvent.press(await screen.findByRole('button', { name: t('food.form.save') }));
    expect(await screen.findByText(t('food.form.unitRequired'))).toBeTruthy();
    expect(mockFood.saveFoodEntry).not.toHaveBeenCalled();
  });
  it('saves an energy-only entry once the whole-portion box is ticked, then goes to that day', async () => {
    mockFood.saveFoodEntry = jest.fn(async () => ok(savedEntry));
    await open(<FoodEntryScreen mode="energy" date={day} />);
    await fireEvent.changeText(await screen.findByLabelText(t('food.energy.value')), '300');
    await fireEvent.press(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await fireEvent.press(screen.getByRole('checkbox', { name: t('food.energy.confirm') }));
    await fireEvent.press(screen.getByRole('button', { name: t('food.form.save') }));
    await waitFor(() =>
      expect(mockFood.saveFoodEntry).toHaveBeenCalledWith(
        expect.objectContaining({
          route: 'energy_only',
          labelEnergyValue: '300',
          energyUnit: 'kcal',
          journalDate: day,
        }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    await waitFor(() => expect(mockRouter.navigate).toHaveBeenCalled());
  });
  it('saves an entry on the journal date picked in the native date picker (Question 763)', async () => {
    mockFood.saveFoodEntry = jest.fn(async () => ok(savedEntry));
    await open(<FoodEntryScreen mode="energy" date={day} />);
    await fireEvent.changeText(await screen.findByLabelText(t('food.energy.value')), '300');
    await fireEvent.press(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await fireEvent.press(screen.getByRole('checkbox', { name: t('food.energy.confirm') }));
    await pickDate(t('food.form.date'), '2026-12-09');
    await fireEvent.press(screen.getByRole('button', { name: t('food.form.save') }));
    await waitFor(() =>
      expect(mockFood.saveFoodEntry).toHaveBeenCalledWith(
        expect.objectContaining({ journalDate: '2026-12-09' }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('does not send an energy-only entry without the whole-portion box', async () => {
    mockFood.saveFoodEntry = jest.fn(async () => ok(savedEntry));
    await open(<FoodEntryScreen mode="energy" date={day} />);
    await fireEvent.changeText(await screen.findByLabelText(t('food.energy.value')), '300');
    await fireEvent.press(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await fireEvent.press(screen.getByRole('button', { name: t('food.form.save') }));
    expect((await screen.findAllByText(t('food.energy.confirmHint'))).length).toBeGreaterThan(0);
    expect(mockFood.saveFoodEntry).not.toHaveBeenCalled();
  });
  it('shows the energy of the portion from the label before saving', async () => {
    await open(<FoodEntryScreen mode="label" date={day} manual />);
    await fireEvent.changeText(await screen.findByLabelText(t('food.form.value')), '80');
    await fireEvent.press(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await fireEvent.press(screen.getByRole('radio', { name: t('food.basis.per100g') }));
    await fireEvent.changeText(screen.getByLabelText(t('food.form.portion')), '150');
    expect(await screen.findByText(/120/)).toBeTruthy();
  });
  it('does not send while offline', async () => {
    mockOnline = false;
    mockFood.saveFoodEntry = jest.fn(async () => ok(savedEntry));
    await open(<FoodEntryScreen mode="energy" date={day} />);
    await fireEvent.press(await screen.findByRole('button', { name: t('food.form.save') }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(mockFood.saveFoodEntry).not.toHaveBeenCalled();
  });
  it('edits a saved entry: loads it and revises it with its revision', async () => {
    mockFood.reviseFoodEntry = jest.fn(async () => ok(savedEntry));
    await open(<FoodEntryScreen mode="label" date={null} source={{ kind: 'edit', id: ENTRY_ID }} />);
    expect(await screen.findByDisplayValue('Iaurt')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    await waitFor(() =>
      expect(mockFood.reviseFoodEntry).toHaveBeenCalledWith(
        expect.objectContaining({ entryId: ENTRY_ID, baseRevision: 2 }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('shows the conflict choice when the entry changed elsewhere', async () => {
    mockFood.reviseFoodEntry = jest.fn(async () =>
      err({ kind: 'stale_revision', current: { ...entry({ revision: 5 }) } }),
    );
    await open(<FoodEntryScreen mode="label" date={null} source={{ kind: 'edit', id: ENTRY_ID }} />);
    await screen.findByDisplayValue('Iaurt');
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    expect((await screen.findAllByText(t('conflict.title'))).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: t('conflict.reapply') })).toBeTruthy();
  });
  it('says the entry is gone when the edit source is missing', async () => {
    mockFood.getFoodEntry = jest.fn(async () => err({ kind: 'not_found' }));
    await open(<FoodEntryScreen mode="label" date={null} source={{ kind: 'edit', id: ENTRY_ID }} />);
    expect(await screen.findByText(t('food.detail.missing'))).toBeTruthy();
  });
  it('asks before leaving a changed form', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await open(<FoodEntryScreen mode="energy" date={day} />);
    await fireEvent.changeText(await screen.findByLabelText(t('food.energy.value')), '300');
    await fireEvent.press(screen.getByRole('button', { name: t('action.back') }));
    expect(alert).toHaveBeenCalledWith(t('food.form.discard.title'), undefined, expect.any(Array));
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
  it('leaves an untouched form at once', async () => {
    await open(<FoodEntryScreen mode="energy" date={day} />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.back') }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});
