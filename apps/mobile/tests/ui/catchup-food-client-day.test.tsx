// D-729 catch-up, the trainer's client food day (native): the answer is cleared on revoke (Task 798, BR-024) and each entry
// shows its time in the entry's zone, only when one was entered (Task 905).
import type { Connection } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { tDayReview } from '@reps/i18n/day-review';
import { screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { deferred, focusAgain, foodEntry, ports, resetFakes, state } from './catchup-food-mocks.ts';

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
  foodTrainerDayReviews: {
    getClientDayReview: (query: unknown) =>
      (
        jest.requireActual('./catchup-food-mocks.ts').ports.foodTrainerDayReviews?.getClientDayReview ??
        (async () => ({ ok: true, value: null }))
      )(query),
  },
}));
const mockConsent = { getConnection: jest.fn() };
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_t, name: string) => (mockConsent as Record<string, unknown>)[name] }),
}));
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: new Proxy({}, { get: () => async () => ({ ok: false, error: { kind: 'offline' } }) }),
}));

import { ClientFoodDayScreen } from '../../src/features/coaching/client-food-screen.tsx';

const REL = '44444444-4444-4444-8444-444444444444';
const connection = (nutrition: 'shared' | 'not_shared') =>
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
    grants: { workouts: { state: 'shared', version: 1 }, nutrition: { state: nutrition, version: 1 } },
  }) as Connection;
const open = () => renderInSession(<ClientFoodDayScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
const reads = ports.foodTrainerReads;

beforeEach(() => {
  resetFakes();
  state.params = { relationshipId: REL };
  mockConsent.getConnection.mockReset().mockResolvedValue(ok(connection('shared')));
  ports.foodData.getGoals = jest.fn(async () => ok([]));
  reads.getClientFoodDay = jest.fn(async () => ok([foodEntry()]));
});

describe('client food day after a revoke (Task 798)', () => {
  it('drops the rows on revoke and shows loading, never the old rows, until the refetch after a re-share', async () => {
    await open();
    expect(await screen.findByText('Iaurt')).toBeTruthy();

    mockConsent.getConnection.mockResolvedValue(ok(connection('not_shared')));
    await focusAgain();
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
    expect(screen.queryByText('Iaurt')).toBeNull();

    const answer = deferred<unknown>();
    reads.getClientFoodDay?.mockImplementation(() => answer.promise);
    mockConsent.getConnection.mockResolvedValue(ok(connection('shared')));
    await focusAgain();
    await waitFor(() => expect(screen.queryByText(t('error.denied'))).toBeNull());
    expect(screen.queryByText('Iaurt')).toBeNull();
    expect(screen.getByText(t('state.loading'))).toBeTruthy();

    answer.resolve(ok([foodEntry({ foodName: 'Orez' })]));
    expect(await screen.findByText('Orez')).toBeTruthy();
    expect(screen.queryByText('Iaurt')).toBeNull();
  });
});

describe('client food day entry time (Task 905)', () => {
  it('shows the time in the zone of the entry, not of the phone', async () => {
    reads.getClientFoodDay = jest.fn(async () =>
      ok([foodEntry({ eatenAt: '2026-12-10T06:15:00.000Z', entryZone: 'Asia/Tokyo' })]),
    );
    await open();
    expect(await screen.findByText(/^15:15 · /)).toBeTruthy();
  });
  it('shows no time when none was entered', async () => {
    await open();
    await screen.findByText('Iaurt');
    expect(screen.queryByText(/\d\d:\d\d/)).toBeNull();
  });
});

// Task 234: the trainer sees the client's reviewed mark, and only under the nutrition grant.
it('shows the client’s reviewed mark only while nutrition is shared', async () => {
  const getClientDayReview = jest.fn(async ({ clientId, date }: { clientId: string; date: string }) =>
    ok({ id: 'r', clientId, journalDate: date, createdAt: '2026-12-28T10:00:00.000Z' }),
  );
  ports.foodTrainerDayReviews = { getClientDayReview };
  await open();
  expect(await screen.findByText(tDayReview('food.dayReview.client'))).toBeTruthy();

  mockConsent.getConnection.mockResolvedValue(ok(connection('not_shared')));
  await focusAgain();
  expect(await screen.findByText(t('error.denied'))).toBeTruthy();
  expect(screen.queryByText(tDayReview('food.dayReview.client'))).toBeNull();
});
