// D-729 catch-up, strength rows: the calendar's "today" name (Audit L-86), the trainer's session list "more" and the
// exercise id of the exercise reads (Task 782), the strength part of the history screen (Task 897).
import type { Connection } from '@reps/domain-consent';
import { formatCivilDate, t } from '@reps/i18n';
import { addDays, civilDateAt, deviceZone } from '@reps/shared/time';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { EX, router, set, state, strength, workout } from './catchup-strength-mocks.tsx';
import { ACCOUNT_ID, fakeIdentity, ok, err, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => jest.requireActual('./catchup-strength-mocks.tsx').expoRouter());
jest.mock('../../src/platform/network.ts', () => {
  const { state } = jest.requireActual('./catchup-strength-mocks.tsx');
  return { useOnline: () => state.online, isOnline: () => state.online };
});
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
jest.mock('../../src/platform/commands.ts', () => ({
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/platform/features.ts', () => ({ newOperationId: () => '22222222-2222-4222-8222-222222222222' }));
const mockConsent = { getConnection: jest.fn() };
const mockReads = { listClientSessions: jest.fn() };
const mockStrengthSeries = { getDailySeries: jest.fn() };
const mockFoodSeries = { getDailySeries: jest.fn() };
function mockForward(target: () => Record<string, jest.Mock>) {
  return new Proxy(
    {},
    {
      get:
        (_t, name: string) =>
        (...args: unknown[]) =>
          target()[name]?.(...args),
    },
  );
}
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: mockForward(() => mockConsent),
}));
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodSeriesReads: mockForward(() => mockFoodSeries),
}));
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
  strengthTrainerReads: mockForward(() => mockReads),
  strengthSeriesReads: mockForward(() => mockStrengthSeries),
}));
jest.mock('../../src/features/coaching/prep-note.tsx', () => ({ PreparationNote: () => null }));

import { enoughFoodData } from '@reps/domain-food';
import { ClientScreen } from '../../src/features/coaching/client-screen.tsx';
import { HistoryScreen } from '../../src/features/overview/HistoryScreen.tsx';
import { CalendarScreen } from '../../src/features/strength/CalendarScreen.tsx';
import { ExerciseHistoryScreen } from '../../src/features/strength/ExerciseHistoryScreen.tsx';
import { ReassignScreen } from '../../src/features/strength/ReassignScreen.tsx';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const today = civilDateAt(new Date().toISOString() as never, deviceZone());

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
  state.online = true;
});

describe('Audit L-86: the calendar names today', () => {
  it('only the day of today carries "today" in its name', async () => {
    strength.calendarDays = jest.fn(async () => ok([]));
    await open(<CalendarScreen month={today.slice(0, 7) as never} />);
    const named = await screen.findByRole('button', { name: new RegExp(`, ${t('date.today')}$`) });
    expect(named.props.accessibilityLabel.startsWith(`${Number(today.slice(8))} `)).toBe(true);
    expect(screen.getAllByRole('button', { name: new RegExp(t('date.today')) })).toHaveLength(1);
  });
});

describe('Task 782: the exercise reads name the exercise', () => {
  it('the exercise history and the reassign screen read that exercise only', async () => {
    strength.listExerciseSessions = jest.fn(async () => ok([workout()]));
    strength.listExercises = jest.fn(async () => ok([{ id: EX, name: 'Genuflexiuni', revision: 1 }]));
    await open(<ExerciseHistoryScreen exerciseId={EX as never} />);
    await screen.findByText('Genuflexiuni');
    expect(strength.listExerciseSessions).toHaveBeenLastCalledWith(EX);
    await open(<ReassignScreen exerciseId={EX as never} sessionNoteCounts={async () => new Map()} />);
    await screen.findByRole('checkbox');
    expect(strength.listExerciseSessions).toHaveBeenCalledTimes(2);
    expect(strength.listExerciseSessions).toHaveBeenLastCalledWith(EX);
    expect(strength.listSessions).toBeUndefined();
  });
});

describe('Task 782: the trainer session list shows more', () => {
  const connection = {
    relationshipId: '44444444-4444-4444-8444-444444444444',
    myPosition: 'trainer',
    clientId: '55555555-5555-4555-8555-555555555555',
    trainerId: ACCOUNT_ID,
    clientName: 'Maria',
    clientEmail: 'maria@exemplu.ro',
    clientLabel: null,
    trainerName: 'Dan',
    trainerEmail: 'dan@exemplu.ro',
    acceptedAt: '2026-12-01T10:00:00.000Z',
    grants: { workouts: { state: 'shared', version: 1 }, nutrition: { state: 'not_shared', version: 1 } },
  } as unknown as Connection;
  const sessions = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      workout({ id: `w${i}`, sets: [set({ exerciseName: `Ex${String(i).padStart(2, '0')}` })] }),
    );
  const rows = () => screen.queryAllByRole('button', { name: /, Ex\d\d/ });

  it('reads one more than the shown page, and more on request until none is left', async () => {
    mockConsent.getConnection.mockImplementation(async () => ok(connection));
    state.params = { relationshipId: connection.relationshipId };
    mockReads.listClientSessions.mockImplementation(async (_client: string, { limit }: { limit: number }) =>
      ok(sessions(Math.min(limit, 25))),
    );
    await open(<ClientScreen />);
    await waitFor(() => expect(rows()).toHaveLength(20));
    expect(mockReads.listClientSessions).toHaveBeenLastCalledWith(connection.clientId, { limit: 21 });
    await press(t('workouts.loadMore'));
    await waitFor(() => expect(rows()).toHaveLength(25));
    expect(mockReads.listClientSessions).toHaveBeenLastCalledWith(connection.clientId, { limit: 41 });
    expect(screen.queryByRole('button', { name: t('workouts.loadMore') })).toBeNull();
  });
});

describe('Task 897: the strength part of the history screen', () => {
  beforeEach(() => mockFoodSeries.getDailySeries.mockImplementation(async () => ok([])));
  const days = [
    { sessionDate: '2026-12-01', sessionCount: 1, setCount: 4 },
    { sessionDate: '2026-12-03', sessionCount: 2, setCount: 1200 },
  ];

  it('reads the 7, 30 and 90 day ranges and shows one row per day with its set count', async () => {
    mockStrengthSeries.getDailySeries.mockImplementation(async () => ok(days));
    await open(<HistoryScreen />);
    expect(await screen.findByText(formatCivilDate('2026-12-03' as never, 'dayMonth'))).toBeTruthy();
    expect(screen.getByText(formatCivilDate('2026-12-01' as never, 'dayMonth'))).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('1.200')).toBeTruthy(); // ro-RO, the set count the database gave
    expect(mockStrengthSeries.getDailySeries).toHaveBeenLastCalledWith(addDays(today, -6), today);
    for (const [range, back] of [
      ['charts.range.30', 29],
      ['charts.range.90', 89],
    ] as const) {
      await fireEvent.press(screen.getByRole('radio', { name: t(range) }));
      await waitFor(() =>
        expect(mockStrengthSeries.getDailySeries).toHaveBeenLastCalledWith(addDays(today, -back), today),
      );
    }
  });

  it('says there is no workout in the range', async () => {
    mockStrengthSeries.getDailySeries.mockImplementation(async () => ok([]));
    await open(<HistoryScreen />);
    expect(await screen.findByText(t('charts.strength.empty'))).toBeTruthy();
  });

  it('says a failed read and retries it', async () => {
    mockStrengthSeries.getDailySeries
      .mockImplementationOnce(async () => err({ kind: 'offline' }))
      .mockImplementation(async () => ok(days));
    await open(<HistoryScreen />);
    expect(await screen.findByText(t('charts.loadFailed'))).toBeTruthy();
    await press(t('action.retry'));
    expect(await screen.findByText('1.200')).toBeTruthy();
  });

  it('enough food data means 5 logged days of the last 7 of the window', () => {
    const to = '2026-12-10' as never;
    const day = (journalDate: string, lines: unknown[] = [{}]) => ({ totals: { journalDate, lines } }) as never;
    const five = ['04', '05', '06', '07', '10'].map((d) => day(`2026-12-${d}`));
    expect(enoughFoodData(five, to)).toBe(true);
    expect(enoughFoodData(five.slice(1), to)).toBe(false);
    expect(enoughFoodData([day('2026-12-03'), ...five.slice(1)], to)).toBe(false); // outside the last 7
    expect(enoughFoodData([day('2026-12-04', []), ...five.slice(1)], to)).toBe(false); // a day with no entry
    expect(router.push).not.toHaveBeenCalled();
  });
});
