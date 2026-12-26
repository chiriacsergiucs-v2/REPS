// Audit batch B025 (P5-35) and B005 (P1-36, phone half): the sharing screen speaks a requested and a confirmed change and
// keeps the pressed button (disabled) while it waits; after a confirmed revoke whose reload fails, no old "shared" state
// is shown.
import { setUuidSource } from '@reps/backend';
import type { Connection } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { ACCOUNT_ID, OP_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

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

import { categoryName, stateName } from '../../src/features/consent/format.ts';
import { SharingScreen } from '../../src/features/consent/SharingScreen.tsx';

setUuidSource(() => OP_ID);
const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const REL = '44444444-4444-4444-8444-444444444444';

const connection = (workouts: 'shared' | 'not_shared', version: number) =>
  ({
    relationshipId: REL,
    myPosition: 'client',
    clientId: ACCOUNT_ID,
    trainerName: 'Dan Antrenor',
    trainerEmail: 'dan@exemplu.ro',
    grants: { workouts: { state: workouts, version }, nutrition: { state: 'not_shared', version: 1 } },
  }) as Connection;

const rowName = (action: 'sharing.share' | 'sharing.revoke') =>
  t('a11y.itemAction', { action: t(action), item: categoryName('workouts') });
const change = async (action: 'sharing.share' | 'sharing.revoke') => {
  await fireEvent.press(await screen.findByRole('button', { name: rowName(action) }));
  // The dialog's confirm button carries the action alone.
  await fireEvent.press(screen.getByRole('button', { name: t(action) }));
};
const open = () =>
  renderInSession(<SharingScreen relationshipId={REL} />, fakeIdentity({ restoreSession: async () => ok(session) }));

beforeEach(() => {
  jest.clearAllMocks();
  mockConsent.getGrantHistory.mockResolvedValue(ok([]));
});

it('announces the requested and the confirmed state, and keeps the button disabled while it waits', async () => {
  let current = connection('not_shared', 1);
  mockConsent.getConnection.mockImplementation(async () => ok(current));
  let answer: (value: unknown) => void = () => undefined;
  mockConsent.changeGrant.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await open();
  await change('sharing.share');

  expect(announce).toHaveBeenCalledWith(`${categoryName('workouts')}: ${t('sharing.requested')}`);
  expect(screen.getByText(t('sharing.requested'))).toBeTruthy();
  expect(screen.getByRole('button', { name: rowName('sharing.share') })).toBeDisabled();
  expect(announce).not.toHaveBeenCalledWith(`${categoryName('workouts')}: ${stateName('shared')}`);

  current = connection('shared', 2);
  await act(async () => answer(ok({})));
  expect(announce).toHaveBeenCalledWith(`${categoryName('workouts')}: ${stateName('shared')}`);
  expect(await screen.findByRole('button', { name: rowName('sharing.revoke') })).toBeEnabled();
});

it('never shows a revoked grant as shared when the reload after the revoke fails', async () => {
  mockConsent.getConnection
    .mockResolvedValueOnce(ok(connection('shared', 1)))
    .mockResolvedValueOnce(err({ kind: 'offline' }))
    .mockResolvedValue(ok(connection('not_shared', 2)));
  mockConsent.changeGrant.mockResolvedValue(ok({}));
  await open();
  await change('sharing.revoke');

  const retry = await screen.findByRole('button', { name: t('action.retry') });
  expect(screen.queryByText(stateName('shared'))).toBeNull();
  await fireEvent.press(retry);
  await waitFor(() => expect(screen.getAllByText(stateName('not_shared'))).toHaveLength(2));
  expect(screen.queryByText(stateName('shared'))).toBeNull();
});
