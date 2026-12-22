// Task 750 (planning/test-gaps.md row 748, unit): sign-out in the session provider cleans up the import state, and a
// resend that was in flight at sign-out cannot keep its result (generation guard of `resendAndKeep`, Task 748).
import { act, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { clearImportSession, importSessionGeneration, sentImportFor } from '@reps/domain-transfer';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockResend = jest.fn();
const mockTransfer = {
  discardImportDraft: jest.fn(async () => undefined),
  discardSentImport: jest.fn(async () => undefined),
  saveSentImport: jest.fn(async () => undefined),
  purgeImportRecordsExcept: jest.fn(async () => undefined),
  readSentImport: jest.fn(async () => ({ ok: true, value: null })),
};
jest.mock('../../src/platform/features.ts', () => ({
  resendPendingCommands: (...args: unknown[]) => mockResend(...args),
}));
jest.mock('../../src/platform/commands.ts', () => ({
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('@reps/domain-transfer'),
  transferData: new Proxy({}, { get: (_t, name: string) => (mockTransfer as Record<string, unknown>)[name] }),
}));

import { useSession } from '../../src/session/session.tsx';

const summary = {
  batchId: 'b1',
  rowCount: 3,
  importedCount: 2,
  duplicateCount: 1,
  possibleDuplicateSkippedCount: 0,
  unresolvedCount: 0,
  needsConfirmationCount: 0,
  sessionIds: ['a'],
  unresolvedLabels: [],
};
const answered = {
  ok: true,
  value: { answers: [{ name: 'transfer_import_batch', result: { ok: true, value: summary } }] },
};

let api: ReturnType<typeof useSession> | null = null;
function Probe() {
  api = useSession();
  return <Text>{api.account ? 'in' : 'out'}</Text>;
}
function current() {
  if (api === null) throw new Error('Probe not rendered');
  return api;
}
const signedInIdentity = () =>
  fakeIdentity({ restoreSession: async () => ok(session), signOut: jest.fn(async () => ok(null)) as never });

beforeEach(() => {
  jest.clearAllMocks();
  clearImportSession();
  api = null;
  mockResend.mockResolvedValue({ ok: true, value: { answers: [] } });
});

describe('SessionProvider sign-out', () => {
  it('bumps the import generation, discards the import draft and the kept result, then drops the account', async () => {
    const identity = signedInIdentity();
    await renderInSession(<Probe />, identity, { gate: false });
    expect(await screen.findByText('in')).toBeTruthy();
    const before = importSessionGeneration();

    await act(async () => {
      await current().signOut();
    });

    expect(importSessionGeneration()).toBeGreaterThan(before);
    expect(mockTransfer.discardImportDraft).toHaveBeenCalledWith(ACCOUNT_ID);
    expect(mockTransfer.discardSentImport).toHaveBeenCalledWith(ACCOUNT_ID);
    expect(identity.signOut).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('out')).toBeTruthy();
    expect(current().expired).toBe(false);
  });

  it('clears the held import result at sign-out', async () => {
    mockResend.mockResolvedValue(answered);
    await renderInSession(<Probe />, signedInIdentity(), { gate: false });
    expect(await screen.findByText('in')).toBeTruthy();
    await act(async () => {});
    expect(sentImportFor(ACCOUNT_ID)).toEqual(summary);

    await act(async () => {
      await current().signOut();
    });
    expect(sentImportFor(ACCOUNT_ID)).toBeNull();
  });

  it('a resend answered after sign-out keeps nothing (stale generation)', async () => {
    let release: (value: unknown) => void = () => undefined;
    mockResend.mockReturnValue(new Promise((resolve) => (release = resolve)));
    await renderInSession(<Probe />, signedInIdentity(), { gate: false });
    expect(await screen.findByText('in')).toBeTruthy();
    expect(mockResend).toHaveBeenCalledWith(ACCOUNT_ID);

    await act(async () => {
      await current().signOut();
    });
    await act(async () => {
      release(answered); // the resend from before sign-out answers late
    });

    expect(sentImportFor(ACCOUNT_ID)).toBeNull();
    expect(mockTransfer.saveSentImport).not.toHaveBeenCalled();
    // the only draft discard is the sign-out's own; the stale resend added none
    expect(mockTransfer.discardImportDraft).toHaveBeenCalledTimes(1);
  });

  it('a resend started after signing in again keeps its result', async () => {
    await renderInSession(<Probe />, signedInIdentity(), { gate: false });
    expect(await screen.findByText('in')).toBeTruthy();
    await act(async () => {
      await current().signOut();
    });
    mockResend.mockResolvedValue(answered);
    await act(async () => {
      current().signedIn(session);
    });
    expect(sentImportFor(ACCOUNT_ID)).toEqual(summary);
    expect(mockTransfer.saveSentImport).toHaveBeenCalledTimes(1);
  });
});
