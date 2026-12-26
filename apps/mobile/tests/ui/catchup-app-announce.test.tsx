// Test catch-up (planning/test-gaps.md, W4 L-37 and Audit L-35): the delete and form announcements of the food day, water
// and active workout, and the item-named delete buttons of the water rows. The comment announcements are in
// catchup-app-coaching.test.tsx.
import { t } from '@reps/i18n';
import { civilDateAt, deviceZone, type Instant } from '@reps/shared/time';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Alert } from 'react-native';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), navigate: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
  return {
    router,
    useRouter: () => router,
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: jest.fn(),
    useFocusEffect: (effect: () => undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  newId: () => '99999999-9999-4999-8999-999999999999',
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) => run('op'),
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
const mockFood: Record<string, jest.Mock> = {};
const mockStrength: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodData: new Proxy({}, { get: (_t, name: string) => (mockFood[name] ??= jest.fn(mockOffline)) }),
}));
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: new Proxy({}, { get: (_t, name: string) => (mockStrength[name] ??= jest.fn(mockOffline)) }),
}));

import { FoodDayScreen } from '../../src/features/food/DayScreen.tsx';
import { WaterSection } from '../../src/features/food/WaterSection.tsx';
import { ActiveWorkoutScreen } from '../../src/features/strength/ActiveWorkoutScreen.tsx';

const today = civilDateAt(new Date().toISOString() as Instant, deviceZone());
const EX = '88888888-8888-4888-8888-888888888888';
const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const button = (name: string) => screen.findByRole('button', { name });
const confirmDelete = async () => {
  const buttons = alert.mock.calls.at(-1)?.[2] as { style?: string; onPress?: () => void }[];
  await act(async () => buttons.find((b) => b.style === 'destructive')?.onPress?.());
};
const water = (id: string, amountMl: number) => ({ id, amountMl, revision: 1, journalDate: today });

beforeEach(() => {
  jest.clearAllMocks();
  for (const store of [mockFood, mockStrength])
    for (const key of Object.keys(store)) Reflect.deleteProperty(store, key);
});

describe('water rows', () => {
  it('names each delete by its row, even for equal amounts, and announces the delete', async () => {
    mockFood.getWaterDay = jest.fn(async () => ok({ entries: [water('w1', 250), water('w2', 250)], totalMl: 500 }));
    mockFood.deleteWaterEntry = jest.fn(async () => ok(water('w1', 250)));
    await open(<WaterSection date={today} accountId={ACCOUNT_ID} onChanged={jest.fn()} />);
    await screen.findAllByRole('button', { name: new RegExp(`^${t('action.delete')}: `) });
    const names = screen
      .getAllByRole('button', { name: new RegExp(`^${t('action.delete')}: `) })
      .map((b) => String(b.props.accessibilityLabel));
    expect(new Set(names).size).toBe(2);
    await fireEvent.press(screen.getByRole('button', { name: names[0] as string }));
    await confirmDelete();
    await waitFor(() => expect(announce).toHaveBeenCalledWith(t('food.water.deleted')));
  });
});

describe('food day', () => {
  it('announces a deleted entry', async () => {
    const entry = {
      id: 'e1',
      revision: 1,
      route: 'label',
      foodName: 'Iaurt',
      energyValue: '120',
      energyUnit: 'kcal',
      portionQuantity: null,
      portionMeasure: null,
    };
    mockFood.getFoodDay = jest.fn(async () =>
      ok({ date: today, entries: [entry], totals: { journalDate: today, lines: [] } }),
    );
    mockFood.deleteFoodEntry = jest.fn(async () => ok(entry));
    await open(<FoodDayScreen date={null} onDate={jest.fn()} />);
    await fireEvent.press(await button(t('a11y.itemOptions', { item: 'Iaurt' })));
    await fireEvent.press(await button(t('action.delete')));
    await confirmDelete();
    await waitFor(() => expect(announce).toHaveBeenCalledWith(t('food.deleted')));
  });
});

describe('active workout', () => {
  const draft = {
    accountId: ACCOUNT_ID,
    schemaVersion: 1,
    sessionId: 'w9',
    sessionDate: '2026-12-17',
    entryZone: 'Europe/Bucharest',
    startedAt: '2026-12-17T08:00:00.000Z',
    status: 'in_progress',
    finishOperationId: null,
    sets: [
      {
        id: 's1',
        exerciseId: EX,
        position: 1,
        loadValue: '100',
        loadUnit: 'kg',
        reps: 5,
        exerciseName: 'Genuflexiuni',
        savedAt: '2026-12-17T08:05:00.000Z',
      },
    ],
    restTimerRun: null,
  };
  beforeEach(() => {
    mockStrength.loadDraft = jest.fn(async () => ok(draft));
    mockStrength.saveDraft = jest.fn(async () => ok(undefined));
    mockStrength.listExercises = jest.fn(async () => ok([{ id: EX, name: 'Genuflexiuni', revision: 1 }]));
    mockStrength.restTimers = jest.fn(async () => ok([]));
    mockStrength.reminders = jest.fn(async () =>
      ok([{ exerciseId: EX, body: 'Spatele drept', revision: 2, deletedAt: null }]),
    );
    mockStrength.equipment = jest.fn(async () => ok(null));
    mockStrength.resumePrefill = jest.fn(async () => null);
  });

  it('announces the opening set form and a deleted set', async () => {
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(await button(t('a11y.itemAction', { action: t('active.addSet'), item: 'Genuflexiuni' })));
    expect(announce).toHaveBeenCalledWith(t('active.setForm', { exercise: 'Genuflexiuni' }));
    const menus = screen.getAllByRole('button', { name: new RegExp('Genuflexiuni') });
    const setMenu = menus.find((b) => /100/.test(String(b.props.accessibilityLabel)));
    await fireEvent.press(setMenu as never);
    await fireEvent.press(await button(t('active.deleteSet')));
    await waitFor(() => expect(announce).toHaveBeenCalledWith(t('active.setDeleted')));
  });

  it('announces a removed reminder', async () => {
    mockStrength.setReminderDeleted = jest.fn(async () =>
      ok({ exerciseId: EX, body: 'Spatele drept', revision: 3, deletedAt: '2026-12-17T10:00:00.000Z' }),
    );
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(await button(t('exercise.menu', { exercise: 'Genuflexiuni' })));
    await fireEvent.press(await button(t('exercise.reminder')));
    await fireEvent.press(await button(t('reminder.remove')));
    await waitFor(() => expect(announce).toHaveBeenCalledWith(t('reminder.removed')));
  });
});
