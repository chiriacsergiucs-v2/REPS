// D-729 catch-up, food parts of Audit L-5, L-24, L-60: a failed Undo keeps its control and can be repeated; after a
// revision conflict the fasting and routine forms close and the next save carries the new revision.
import { t } from '@reps/i18n';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { DAY, ENTRY_ID, foodDay, foodEntry, ports, resetFakes } from './catchup-food-mocks.ts';

jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
jest.mock('../../src/platform/network.ts', () => {
  const { state } = jest.requireActual('./catchup-food-mocks.ts');
  return { useOnline: () => state.online, isOnline: () => state.online };
});
let mockOperations = 0;
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => `22222222-2222-4222-8222-${String(++mockOperations).padStart(12, '0')}`,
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
jest.mock('@reps/domain-food', () =>
  jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
);
import { FoodDayScreen } from '../../src/features/food/DayScreen.tsx';
import { FoodEntryDetailScreen } from '../../src/features/food/EntryDetailScreen.tsx';
import { FastingSection } from '../../src/features/food/FastingSection.tsx';
import { RoutineScreen } from '../../src/features/food/RoutineScreen.tsx';
import { WaterSection } from '../../src/features/food/WaterSection.tsx';

const food = ports.foodData;
const ACCOUNT = session.accountId;
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const inputs = (mock: jest.Mock | undefined) => (mock?.mock.calls ?? []).map((call) => call[0]);
const ids = (mock: jest.Mock | undefined) =>
  (mock?.mock.calls ?? []).map((call) => (call[1] as { operationId: string }).operationId);
const confirm = (alert: jest.SpyInstance) =>
  alert.mock.calls[0]?.[2]?.find((b: { style?: string }) => b.style === 'destructive')?.onPress?.();
const undoButton = () => screen.queryByRole('button', { name: t('action.undoDelete') });
/** Fails unconfirmed once, then answers. */
const failOnce = (value: unknown) =>
  jest
    .fn()
    .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
    .mockResolvedValue(ok(value));

/** Presses Undo, sees it fail and stay, presses it again with the same input and operation id. */
async function repeatUndo(mock: jest.Mock, expected: Record<string, unknown>) {
  await press(t('action.undoDelete'));
  expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
  expect(undoButton()).toBeTruthy();
  await press(t('action.undoDelete'));
  await waitFor(() => expect(undoButton()).toBeNull());
  expect(screen.queryByText(t('food.form.unconfirmed'))).toBeNull();
  expect(inputs(mock)).toEqual([expected, expected]);
  expect(ids(mock)[1]).toBe(ids(mock)[0]);
}

let alert: jest.SpyInstance;
beforeEach(() => {
  resetFakes();
  food.getGoals = jest.fn(async () => ok([]));
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});
afterEach(() => alert.mockRestore());

describe('a failed Undo can be repeated (Audit L-5)', () => {
  it('on the food day', async () => {
    food.getFoodDay = jest.fn(async () => ok(foodDay()));
    food.deleteFoodEntry = jest.fn(async () => ok(foodEntry({ revision: 3 })));
    food.undoDeleteFoodEntry = failOnce(foodEntry({ revision: 4 }));
    await open(<FoodDayScreen date={DAY as never} onDate={() => undefined} />);
    await press(t('a11y.itemOptions', { item: 'Iaurt' }));
    await press(t('action.delete'));
    confirm(alert);
    await repeatUndo(food.undoDeleteFoodEntry, { entryId: ENTRY_ID, baseRevision: 3 });
  });

  it('on the entry screen', async () => {
    food.getFoodEntry = jest.fn(async () => ok(foodEntry({ deletedAt: '2026-12-11T08:00:00.000Z', revision: 3 })));
    food.undoDeleteFoodEntry = failOnce(foodEntry({ revision: 4 }));
    await open(<FoodEntryDetailScreen entryId={ENTRY_ID as never} />);
    await repeatUndo(food.undoDeleteFoodEntry, { entryId: ENTRY_ID, baseRevision: 3 });
  });

  it('for water', async () => {
    const water = { id: 'w1', amountMl: 250, revision: 1 };
    food.getWaterDay = jest.fn(async () => ok({ date: DAY, totalMl: 250, entries: [water] }));
    food.deleteWaterEntry = jest
      .fn()
      .mockResolvedValueOnce(ok({ ...water, revision: 2 }))
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok({ ...water, revision: 3 }));
    await open(<WaterSection date={DAY as never} accountId={ACCOUNT} onChanged={() => undefined} />);
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('action.delete')}: `) }));
    confirm(alert);
    await press(t('action.undoDelete'));
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    expect(undoButton()).toBeTruthy();
    await press(t('action.undoDelete'));
    await waitFor(() => expect(undoButton()).toBeNull());
    expect(screen.queryByText(t('food.form.unconfirmed'))).toBeNull();
    const undo = { entryId: 'w1', baseRevision: 2, deleted: false };
    expect(inputs(food.deleteWaterEntry).slice(1)).toEqual([undo, undo]);
    expect(ids(food.deleteWaterEntry)[2]).toBe(ids(food.deleteWaterEntry)[1]);
  });
});

describe('after a conflict the next save uses the new revision (Audit L-24, L-60)', () => {
  it('closes the fasting form on a stale revision and revises with the revision read again', async () => {
    const fast = { id: 'f1', revision: 1, startedAt: '2026-12-10T06:00:00.000Z', endedAt: null };
    food.getFasts = jest
      .fn()
      .mockResolvedValueOnce(ok([fast]))
      .mockResolvedValue(ok([{ ...fast, revision: 5 }]));
    food.reviseFast = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'stale_revision' }))
      .mockResolvedValue(ok({ ...fast, revision: 6 }));
    await open(<FastingSection accountId={ACCOUNT} />);
    await press(t('food.fasting.edit'));
    await press(t('action.saveChanges'));
    expect(await screen.findByText(t('conflict.title'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('action.saveChanges') })).toBeNull();
    await waitFor(() => expect(food.getFasts).toHaveBeenCalledTimes(2));
    await press(t('food.fasting.edit'));
    await press(t('action.saveChanges'));
    await waitFor(() => expect(food.reviseFast).toHaveBeenCalledTimes(2));
    expect(inputs(food.reviseFast)).toMatchObject([{ baseRevision: 1 }, { baseRevision: 5 }]);
    expect(ids(food.reviseFast)[1]).not.toBe(ids(food.reviseFast)[0]);
  });

  it('closes the routine form on a stale revision and saves with the revision read again', async () => {
    const item = {
      id: 'r1',
      revision: 1,
      foodName: 'Ovăz',
      labelEnergyValue: '80',
      energyUnit: 'kcal',
      basis: 'per_100_g',
      portionQuantity: '150',
      weekdays: [1],
      active: true,
    };
    ports.foodSuggestions.getRoutineSources = jest
      .fn()
      .mockResolvedValueOnce(ok({ items: [item] }))
      .mockResolvedValue(ok({ items: [{ ...item, revision: 5 }] }));
    ports.foodRoutineItems.saveRoutineItem = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'stale_revision' }))
      .mockResolvedValue(ok({}));
    const save = ports.foodRoutineItems.saveRoutineItem;
    await open(<RoutineScreen itemId={null} />);
    await press(t('food.suggestions.edit', { name: 'Ovăz' }));
    await press(t('action.save'));
    expect(await screen.findByText(t('conflict.title'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('action.save') })).toBeNull();
    await waitFor(() => expect(ports.foodSuggestions.getRoutineSources).toHaveBeenCalledTimes(2));
    await press(t('food.suggestions.edit', { name: 'Ovăz' }));
    await press(t('action.save'));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(inputs(save)).toMatchObject([{ baseRevision: 1 }, { baseRevision: 5 }]);
    expect(ids(save)[1]).not.toBe(ids(save)[0]);
  });
});

describe('one Undo at a time on the entry screen', () => {
  it('a second press while the first is in flight sends nothing', async () => {
    let answer!: (value: unknown) => void;
    food.getFoodEntry = jest.fn(async () => ok(foodEntry({ deletedAt: '2026-12-11T08:00:00.000Z', revision: 3 })));
    food.undoDeleteFoodEntry = jest.fn(() => new Promise((resolve) => (answer = resolve)));
    await open(<FoodEntryDetailScreen entryId={ENTRY_ID as never} />);
    await press(t('action.undoDelete'));
    await press(t('action.undoDelete'));
    expect(food.undoDeleteFoodEntry).toHaveBeenCalledTimes(1);
    await act(async () => answer(ok(foodEntry({ revision: 4 }))));
  });
});
