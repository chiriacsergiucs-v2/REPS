// Task 715 part C (D-729 catch-up for Task 708): the food day screen. The food data port is a fake whose methods answer
// "offline" unless a test supplies them; the sections below the day (macros, targets, water, fasting) then stay quiet.
import { t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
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
  // Focus is not simulated: the refocus read (Task 777) runs only after a second focus.
  return { router, useRouter: () => router, useFocusEffect: () => undefined };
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
import { FoodDayScreen } from '../../src/features/food/DayScreen.tsx';
import { commandMessage } from '../../src/features/food/shared.ts';

const TODAY = new Date().toISOString().slice(0, 10) as CivilDate;
const entry = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  revision: 3,
  route: 'label',
  foodName: 'Iaurt',
  energyValue: '120',
  energyUnit: 'kcal',
  portionQuantity: null,
  portionMeasure: null,
  ...over,
});
const day = (entries: unknown[] = [entry()]) => ({
  date: TODAY,
  entries,
  totals: {
    journalDate: TODAY,
    lines: entries.length ? [{ unit: 'kcal', totalUnrounded: '120', entryCount: entries.length }] : [],
  },
});
const open = (onDate = jest.fn(), date: CivilDate | null = null) =>
  renderInSession(
    <FoodDayScreen date={date} onDate={onDate} />,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockFood)) mockFood[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  mockFood.getFoodDay = jest.fn(async () => ok(day()));
  mockFood.getGoals = jest.fn(async () => ok([]));
  // The sections under the day read fine here, so the only retry on screen is the day's own.
  mockFood.getNutrientTargets = jest.fn(async () => ok([]));
  mockFood.getWaterDay = jest.fn(async () => ok({ date: TODAY, entries: [], totalMl: 0 }));
  mockFood.getDayMacros = jest.fn(async () => ok({ journalDate: TODAY, lines: [] }));
  mockFood.getDayNutrients = jest.fn(async () => ok({ journalDate: TODAY, lines: [] }));
});

describe('FoodDayScreen', () => {
  it('lists the day entries and the day total', async () => {
    await open();
    expect(await screen.findByText('Iaurt')).toBeTruthy();
    expect(screen.getAllByText(/120/).length).toBeGreaterThan(0);
  });
  it('says there are no entries for an empty day', async () => {
    mockFood.getFoodDay = jest.fn(async () => ok(day([])));
    await open();
    expect(await screen.findByText(t('food.day.empty'))).toBeTruthy();
  });
  it('shows an error with a retry that reads again', async () => {
    mockFood.getFoodDay = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'invalid' }))
      .mockResolvedValue(ok(day()));
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText('Iaurt')).toBeTruthy();
    expect(mockFood.getFoodDay).toHaveBeenCalledTimes(2);
  });
  it('says the day was not loaded before when offline with nothing cached', async () => {
    mockFood.getFoodDay = jest.fn(async () => err({ kind: 'offline' }));
    await open(jest.fn(), '2020-01-01' as CivilDate); // a day no earlier test cached
    expect(await screen.findByText(t('food.day.offlineNotLoaded'))).toBeTruthy();
  });
  it('moves to the previous and next day through onDate', async () => {
    const onDate = jest.fn();
    await open(onDate);
    await fireEvent.press(await screen.findByRole('button', { name: t('date.prevDay') }));
    await fireEvent.press(screen.getByRole('button', { name: t('date.nextDay') }));
    expect(onDate).toHaveBeenCalledTimes(2);
    expect(onDate.mock.calls[0]?.[0] < TODAY).toBe(true);
    expect(onDate.mock.calls[1]?.[0] > TODAY).toBe(true);
  });
  it('opens the add, energy-only and goals screens and an entry', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: t('journal.addFood') }));
    await fireEvent.press(screen.getByRole('button', { name: t('food.add.label') }));
    await fireEvent.press(screen.getByRole('button', { name: t('journal.addFood') }));
    await fireEvent.press(screen.getByRole('button', { name: t('food.add.energyOnly') }));
    await fireEvent.press(screen.getByRole('button', { name: t('food.goals.link') }));
    await fireEvent.press(screen.getByRole('button', { name: /^Iaurt, / }));
    expect(mockRouter.push).toHaveBeenCalledTimes(4);
  });

  describe('delete and undo', () => {
    const confirmDelete = async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await fireEvent.press(await screen.findByRole('button', { name: t('a11y.itemOptions', { item: 'Iaurt' }) }));
      await fireEvent.press(screen.getByRole('button', { name: t('action.delete') }));
      const buttons = alert.mock.calls[0]?.[2] ?? [];
      return buttons.find((b) => b.style === 'destructive');
    };
    it('asks first, deletes with the entry revision and offers to undo', async () => {
      mockFood.deleteFoodEntry = jest.fn(async () => ok(entry()));
      mockFood.undoDeleteFoodEntry = jest.fn(async () => ok(entry()));
      await open();
      const destructive = await confirmDelete();
      expect(mockFood.deleteFoodEntry).not.toHaveBeenCalled();
      destructive?.onPress?.();
      await waitFor(() =>
        expect(mockFood.deleteFoodEntry).toHaveBeenCalledWith(
          { entryId: 'e1', baseRevision: 3 },
          expect.objectContaining({ operationId: OP_ID }),
        ),
      );
      await fireEvent.press(await screen.findByRole('button', { name: t('action.undoDelete') }));
      await waitFor(() => expect(mockFood.undoDeleteFoodEntry).toHaveBeenCalledTimes(1));
    });
    it('refuses a delete while offline, before any request', async () => {
      mockOnline = false;
      await open();
      await screen.findByText('Iaurt');
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await fireEvent.press(screen.getByRole('button', { name: t('a11y.itemOptions', { item: 'Iaurt' }) }));
      await fireEvent.press(screen.getByRole('button', { name: t('action.delete') }));
      expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
      expect(alert).not.toHaveBeenCalled();
    });
    it('shows an error banner when the delete fails', async () => {
      mockFood.deleteFoodEntry = jest.fn(async () => err({ kind: 'unconfirmed' }));
      await open();
      const destructive = await confirmDelete();
      destructive?.onPress?.();
      expect(await screen.findByText(t(commandMessage({ kind: 'unconfirmed' })))).toBeTruthy();
    });
  });
});
