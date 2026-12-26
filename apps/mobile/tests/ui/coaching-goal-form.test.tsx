// Task 741 (F-093): the trainer's goal form on a client's food day. The consent and food read ports are fakes.
import type { Connection } from '@reps/domain-consent';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { pickDate } from './date-picker.ts';
import { ACCOUNT_ID, OP_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockOnline = true;
const mockParams = { relationshipId: '44444444-4444-4444-8444-444444444444' };
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: () => mockParams,
    Redirect: () => null,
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
const mockConsent: Record<string, jest.Mock> = {};
const mockFoodReads: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_t, name: string) => (mockConsent[name] ??= jest.fn(mockOffline)) }),
}));
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodTrainerReads: new Proxy({}, { get: (_t, name: string) => (mockFoodReads[name] ??= jest.fn(mockOffline)) }),
}));

import { ClientFoodDayScreen } from '../../src/features/coaching/client-food-screen.tsx';

const CLIENT = '55555555-5555-4555-8555-555555555555';
const connection = (nutrition: 'shared' | 'not_shared' = 'shared'): Connection =>
  ({
    relationshipId: mockParams.relationshipId,
    myPosition: 'trainer',
    clientId: CLIENT,
    trainerId: ACCOUNT_ID,
    clientName: 'Maria',
    clientEmail: 'maria@exemplu.ro',
    clientLabel: null,
    trainerName: 'Dan',
    trainerEmail: 'dan@exemplu.ro',
    acceptedAt: '2026-12-01T10:00:00.000Z',
    grants: { workouts: { state: 'shared', version: 1 }, nutrition: { state: nutrition, version: 1 } },
  }) as Connection;
const open = () => renderInSession(<ClientFoodDayScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
const fill = async (energy: string) => {
  await fireEvent.changeText(await screen.findByLabelText(t('food.goals.energy')), energy);
  await fireEvent.press(screen.getByRole('radio', { name: t('food.unit.kcal') }));
};
const save = () => fireEvent.press(screen.getByRole('button', { name: t('tfood.goal.save') }));

beforeEach(() => {
  jest.clearAllMocks();
  for (const store of [mockConsent, mockFoodReads])
    for (const key of Object.keys(store)) store[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  mockConsent.getConnection = jest.fn(async () => ok(connection()));
  mockFoodReads.getClientFoodDay = jest.fn(async () => ok([]));
});

describe('trainer goal form on the client food day', () => {
  it('saves the goal for the client with the entered amounts and the start date', async () => {
    mockFoodReads.saveTrainerGoal = jest.fn(async () => ok({}));
    await open();
    await fill('2000');
    await fireEvent.changeText(screen.getByLabelText(tAuditW4('food.goals.proteinOptional')), '120');
    await pickDate(t('food.goals.from'), '2027-01-04');
    await save();
    await waitFor(() =>
      expect(mockFoodReads.saveTrainerGoal).toHaveBeenCalledWith(
        {
          clientId: CLIENT,
          input: expect.objectContaining({
            energy: { value: '2000', unit: 'kcal' },
            proteinG: '120',
            effectiveFrom: '2027-01-04',
          }),
        },
        expect.objectContaining({ operationId: OP_ID, accountId: ACCOUNT_ID }),
      ),
    );
    expect(await screen.findByText(t('tfood.goal.saved'))).toBeTruthy();
  });
  it('refuses an invalid goal without calling the backend', async () => {
    mockFoodReads.saveTrainerGoal = jest.fn(async () => ok({}));
    await open();
    await fill('0');
    await save();
    expect(await screen.findByText(t('food.goals.invalid'))).toBeTruthy();
    expect(mockFoodReads.saveTrainerGoal).not.toHaveBeenCalled();
  });
  it('says the client has not given consent', async () => {
    mockFoodReads.saveTrainerGoal = jest.fn(async () => err({ kind: 'consent_required' }));
    await open();
    await fill('2000');
    await save();
    expect(await screen.findByText(t('tfood.goal.clientConsent'))).toBeTruthy();
  });
  it('shows the denied message when the database denies the save', async () => {
    mockFoodReads.saveTrainerGoal = jest.fn(async () => err({ kind: 'denied' }));
    await open();
    await fill('2000');
    await save();
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
  });
  it('shows the unconfirmed message so the same action can be retried', async () => {
    mockFoodReads.saveTrainerGoal = jest.fn(async () => err({ kind: 'unconfirmed' }));
    await open();
    await fill('2000');
    await save();
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    expect(screen.queryByText(t('tfood.goal.saved'))).toBeNull();
  });
  it('has no form when nutrition is not shared, and sends no request', async () => {
    mockFoodReads.saveTrainerGoal = jest.fn(async () => ok({}));
    mockConsent.getConnection = jest.fn(async () => ok(connection('not_shared')));
    await open();
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
    expect(screen.queryByText(t('tfood.goal.title'))).toBeNull();
    expect(mockFoodReads.getClientFoodDay).not.toHaveBeenCalled();
    expect(mockFoodReads.saveTrainerGoal).not.toHaveBeenCalled();
  });
  it('has no form while offline', async () => {
    mockOnline = false;
    await open();
    expect(await screen.findByText(t('client.offline'))).toBeTruthy();
    expect(screen.queryByText(t('tfood.goal.title'))).toBeNull();
  });
});
