// Task 715 part C (D-729 catch-up for Task 709): a client's session and a client's food day as the trainer sees them.
// The consent, coaching, strength and food read ports are fakes.
import type { Connection } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockOnline = true;
let mockParams: { relationshipId?: string; sessionId?: string } = {
  relationshipId: '44444444-4444-4444-8444-444444444444',
};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: () => mockParams,
    Redirect: ({ href }: { href: string }) => {
      const { Text } = jest.requireActual('react-native');
      return <Text>{`redirect:${href}`}</Text>;
    },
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
const mockConsent: Record<string, jest.Mock> = {};
const mockCoaching: Record<string, jest.Mock> = {};
const mockReads: Record<string, jest.Mock> = {};
const mockFoodReads: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_t, name: string) => (mockConsent[name] ??= jest.fn(mockOffline)) }),
}));
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: new Proxy({}, { get: (_t, name: string) => (mockCoaching[name] ??= jest.fn(mockOffline)) }),
}));
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodTrainerReads: new Proxy({}, { get: (_t, name: string) => (mockFoodReads[name] ??= jest.fn(mockOffline)) }),
}));
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthTrainerReads: new Proxy({}, { get: (_t, name: string) => (mockReads[name] ??= jest.fn(mockOffline)) }),
}));

import { router as mockRouter } from 'expo-router';
import { ClientFoodDayScreen } from '../../src/features/coaching/client-food-screen.tsx';
import { ClientSessionScreen } from '../../src/features/coaching/session-screen.tsx';

const REL = '44444444-4444-4444-8444-444444444444' as never;
const connection = (over: Partial<Connection> = {}): Connection =>
  ({
    relationshipId: REL,
    myPosition: 'trainer',
    clientId: '55555555-5555-4555-8555-555555555555',
    trainerId: ACCOUNT_ID,
    clientName: 'Maria',
    clientEmail: 'maria@exemplu.ro',
    clientLabel: null,
    trainerName: 'Dan',
    trainerEmail: 'dan@exemplu.ro',
    acceptedAt: '2026-12-01T10:00:00.000Z',
    grants: { workouts: { state: 'shared', version: 1 }, nutrition: { state: 'shared', version: 1 } },
    ...over,
  }) as Connection;
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const workout = (over: Record<string, unknown> = {}) => ({
  id: '55555555-5555-4555-8555-555555555551',
  clientId: '55555555-5555-4555-8555-555555555555',
  sessionDate: '2026-12-10',
  source: 'logged',
  confirmedAt: '2026-12-10T10:00:00.000Z',
  revision: 1,
  deletedAt: null,
  sets: [
    {
      id: 's1',
      exerciseId: 'e1',
      position: 1,
      loadValue: '100',
      loadUnit: 'kg',
      reps: 5,
      exerciseName: 'Genuflexiuni',
      excludedFromComparison: false,
    },
  ],
  ...over,
});
const foodEntry = (over: Record<string, unknown> = {}) => ({
  id: 'f1',
  route: 'label',
  foodName: 'Iaurt',
  energyValue: '120',
  energyUnit: 'kcal',
  portionQuantity: null,
  portionMeasure: null,
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  for (const store of [mockConsent, mockCoaching, mockReads, mockFoodReads])
    for (const key of Object.keys(store)) store[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  mockParams = {
    relationshipId: '44444444-4444-4444-8444-444444444444',
    sessionId: '55555555-5555-4555-8555-555555555551',
  };
  mockConsent.getConnection = jest.fn(async () => ok(connection()));
  mockReads.getClientSession = jest.fn(async () => ok(workout()));
  mockReads.listClientSessions = jest.fn(async () => ok([workout()]));
  mockReads.listPreviousSessions = jest.fn(async () => ok([]));
  mockFoodReads.getClientFoodDay = jest.fn(async () => ok([foodEntry()]));
});

describe('ClientSessionScreen', () => {
  it('shows the clients session: the exercise, its sets and the title with the client name', async () => {
    await open(<ClientSessionScreen />);
    expect(await screen.findByText('Genuflexiuni')).toBeTruthy();
    expect(screen.getByText(/100/)).toBeTruthy();
    expect(screen.getByText(/Maria/)).toBeTruthy();
    expect(mockReads.getClientSession).toHaveBeenCalledWith('55555555-5555-4555-8555-555555555551');
  });
  it('shows the previous session of the same exercise as a comparison line', async () => {
    mockReads.getClientSession = jest.fn(async () =>
      ok(workout({ id: '55555555-5555-4555-8555-555555555552', sessionDate: '2026-12-12', revision: 1 })),
    );
    mockReads.listPreviousSessions = jest.fn(async () => ok([workout()]));
    mockParams = { relationshipId: String(REL), sessionId: '55555555-5555-4555-8555-555555555552' };
    await open(<ClientSessionScreen />);
    expect(
      await screen.findByText(new RegExp(t('trainer.previousSession', { date: '10 dec.' }).slice(0, 12))),
    ).toBeTruthy();
  });
  it('shows the denied screen when the session is no longer shared', async () => {
    mockReads.getClientSession = jest.fn(async () => err({ kind: 'not_found' }));
    await open(<ClientSessionScreen />);
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
  });
  it('offers a retry when the session cannot be read', async () => {
    mockReads.getClientSession = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok(workout()));
    await open(<ClientSessionScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText('Genuflexiuni')).toBeTruthy();
  });
  it('shows no client data while offline', async () => {
    mockOnline = false;
    await open(<ClientSessionScreen />);
    expect(await screen.findByText(t('client.offline'))).toBeTruthy();
    expect(mockReads.getClientSession).not.toHaveBeenCalled();
  });
  it('shows denied for a connection that is not mine as trainer', async () => {
    mockConsent.getConnection = jest.fn(async () => ok(connection({ myPosition: 'client' })));
    await open(<ClientSessionScreen />);
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
  });
});

describe('ClientFoodDayScreen', () => {
  it('lists the clients entries of the day', async () => {
    await open(<ClientFoodDayScreen />);
    expect(await screen.findByText('Iaurt')).toBeTruthy();
    expect(mockFoodReads.getClientFoodDay).toHaveBeenCalledWith(
      expect.objectContaining({ clientId: '55555555-5555-4555-8555-555555555555' }),
    );
  });
  it('says the day is empty', async () => {
    mockFoodReads.getClientFoodDay = jest.fn(async () => ok([]));
    await open(<ClientFoodDayScreen />);
    expect(await screen.findByText(t('food.day.empty'))).toBeTruthy();
  });
  it('reads again for another day', async () => {
    await open(<ClientFoodDayScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('date.prevDay') }));
    await waitFor(() => expect(mockFoodReads.getClientFoodDay).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('button', { name: t('date.today') })).toBeTruthy();
  });
  it('says access is denied when the client does not share nutrition, and reads nothing', async () => {
    mockConsent.getConnection = jest.fn(async () =>
      ok(
        connection({
          grants: { workouts: { state: 'shared', version: 1 }, nutrition: { state: 'not_shared', version: 1 } },
        }),
      ),
    );
    await open(<ClientFoodDayScreen />);
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
    expect(mockFoodReads.getClientFoodDay).not.toHaveBeenCalled();
  });
  it('shows no data while offline', async () => {
    mockOnline = false;
    await open(<ClientFoodDayScreen />);
    expect(await screen.findByText(t('client.offline'))).toBeTruthy();
    expect(mockFoodReads.getClientFoodDay).not.toHaveBeenCalled();
  });
  it('offers a retry when the day cannot be read, and goes back', async () => {
    mockFoodReads.getClientFoodDay = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok([foodEntry()]));
    await open(<ClientFoodDayScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText('Iaurt')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('action.back') }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});
