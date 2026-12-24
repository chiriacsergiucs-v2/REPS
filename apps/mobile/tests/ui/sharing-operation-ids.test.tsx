// Audit D2-3 (BR-019): the operation id of a share or revoke on the sharing screen. An unconfirmed try is retried with
// the same id; a change made after a definitive answer is a new command with a new id.
import { setUuidSource } from '@reps/backend';
import type { Connection } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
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
const mockConsent = { getConnection: jest.fn(), getGrantHistory: jest.fn(), changeGrant: jest.fn() };
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_target, name: string) => (mockConsent as Record<string, unknown>)[name] }),
}));

import { categoryName } from '../../src/features/consent/format.ts';
import { SharingScreen } from '../../src/features/consent/SharingScreen.tsx';

const REL = '44444444-4444-4444-8444-444444444444';
let seq = 0;
setUuidSource(() => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`);

const connection = (state: 'shared' | 'not_shared', version: number) =>
  ({
    relationshipId: REL,
    myPosition: 'client',
    clientId: ACCOUNT_ID,
    trainerId: '55555555-5555-4555-8555-555555555555',
    clientName: 'Ana',
    clientEmail: 'ana@exemplu.ro',
    clientLabel: null,
    trainerName: 'Dan Antrenor',
    trainerEmail: 'dan@exemplu.ro',
    acceptedAt: '2026-12-01T10:00:00.000Z',
    grants: { workouts: { state, version }, nutrition: { state: 'not_shared', version: 1 } },
  }) as Connection;

const press = async (action: 'sharing.share' | 'sharing.revoke') => {
  const name = t('a11y.itemAction', { action: t(action), item: categoryName('workouts') });
  await fireEvent.press(await screen.findByRole('button', { name }));
  // The dialog's confirm button carries the action alone.
  await fireEvent.press(screen.getByRole('button', { name: t(action) }));
};

it('keeps the id across an unconfirmed retry and takes a new one for each later change', async () => {
  let current = connection('not_shared', 1);
  mockConsent.getConnection.mockImplementation(async () => ok(current));
  mockConsent.getGrantHistory.mockResolvedValue(ok([]));
  const becomes = (next: Connection) => async () => {
    current = next;
    return ok({});
  };
  mockConsent.changeGrant
    .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
    .mockImplementationOnce(becomes(connection('shared', 2)))
    .mockImplementationOnce(becomes(connection('not_shared', 3)))
    .mockImplementationOnce(becomes(connection('shared', 4)));
  await renderInSession(
    <SharingScreen relationshipId={REL} />,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );

  await press('sharing.share');
  expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy(); // a share is never reported as not applied
  await press('sharing.share');
  await press('sharing.revoke');
  await press('sharing.share');
  await waitFor(() => expect(mockConsent.changeGrant).toHaveBeenCalledTimes(4));

  const sent = mockConsent.changeGrant.mock.calls.map((call) => (call[1] as { operationId: string }).operationId);
  expect(sent[1]).toBe(sent[0]);
  expect(new Set(sent.slice(1)).size).toBe(3);
});

// UIAC-SCR033-02 T-098: a revoke is recorded and resent, so an unanswered one is never called "not applied".
it('shows an unanswered revoke as unconfirmed and clears it when a reload shows it applied', async () => {
  let current = connection('shared', 1);
  mockConsent.getConnection.mockImplementation(async () => ok(current));
  mockConsent.getGrantHistory.mockResolvedValue(ok([]));
  mockConsent.changeGrant.mockReset();
  mockConsent.changeGrant.mockResolvedValueOnce(err({ kind: 'unconfirmed' })).mockImplementationOnce(async () => {
    current = connection('not_shared', 2); // the resent revoke is applied by the time of this reload
    return ok({});
  });
  await renderInSession(
    <SharingScreen relationshipId={REL} />,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );

  await press('sharing.revoke');
  expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
  expect(screen.queryByText(t('sharing.failed'))).toBeNull();
  await press('sharing.revoke');
  await waitFor(() => expect(screen.queryByText(t('state.unconfirmed'))).toBeNull());
  expect(screen.queryByText(t('sharing.failed'))).toBeNull();
});

it('does not bring back the unconfirmed mark once a reload showed the change applied', async () => {
  let current = connection('not_shared', 1);
  mockConsent.getConnection.mockImplementation(async () => ok(current));
  mockConsent.getGrantHistory.mockResolvedValue(ok([]));
  mockConsent.changeGrant.mockResolvedValue(err({ kind: 'unconfirmed' }));
  await renderInSession(
    <SharingScreen relationshipId={REL} />,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );
  await press('sharing.share');
  expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();

  // Another change on the screen reloads the grants: the first one is applied by now.
  const food = async () => {
    const name = t('a11y.itemAction', { action: t('sharing.share'), item: categoryName('nutrition') });
    await fireEvent.press(await screen.findByRole('button', { name }));
    await fireEvent.press(screen.getByRole('button', { name: t('sharing.share') }));
  };
  mockConsent.changeGrant.mockResolvedValue(ok({}));
  current = connection('shared', 2);
  await food();
  await waitFor(() => expect(screen.queryByText(t('state.unconfirmed'))).toBeNull());

  // Revoked elsewhere, then another reload.
  current = connection('not_shared', 3);
  await food();
  const share = t('a11y.itemAction', { action: t('sharing.share'), item: categoryName('workouts') });
  expect(await screen.findByRole('button', { name: share })).toBeTruthy();
  expect(screen.queryByText(t('state.unconfirmed'))).toBeNull();
});
