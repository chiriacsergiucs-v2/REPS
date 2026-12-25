// Task 715 (D-729 catch-up for Task 709): resendAndKeep sends the account's pending commands once, keeps the answered
// import's result in memory and on the device, drops its draft, and keeps nothing when the person signed out meanwhile.
import { clearImportSession, refusedImportFor, sentImportFor } from '@reps/domain-transfer';
import type { AccountId } from '@reps/shared/ids';

const mockResend = jest.fn();
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: (...args: unknown[]) => mockResend(...args),
}));
const mockTransfer = {
  discardImportDraft: jest.fn(async () => undefined),
  saveSentImport: jest.fn(async () => undefined),
};
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('@reps/domain-transfer'),
  transferData: new Proxy({}, { get: (_t, name: string) => (mockTransfer as Record<string, unknown>)[name] }),
}));

import { resendAndKeep } from '../../src/features/transfer/resend.ts';

const ACCOUNT = '11111111-1111-4111-8111-111111111111' as AccountId;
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
const answered = (overrides: Record<string, unknown> = {}) => ({
  ok: true,
  value: { answers: [{ name: 'transfer_import_batch', result: { ok: true, value: summary } }], ...overrides },
});

beforeEach(() => {
  jest.clearAllMocks();
  clearImportSession();
});

describe('resendAndKeep', () => {
  it('keeps the answered import result in memory and on the device and drops the draft', async () => {
    mockResend.mockResolvedValue(answered());
    await resendAndKeep(ACCOUNT);
    expect(mockResend).toHaveBeenCalledWith(ACCOUNT);
    expect(sentImportFor(ACCOUNT)).toEqual(summary);
    expect(mockTransfer.discardImportDraft).toHaveBeenCalledWith(ACCOUNT);
    expect(mockTransfer.saveSentImport).toHaveBeenCalledTimes(1);
  });
  it('keeps the draft and holds the refusal when the resent import was refused', async () => {
    mockResend.mockResolvedValue({
      ok: true,
      value: { answers: [{ name: 'transfer_import_batch', result: { ok: false, error: { kind: 'invalid' } } }] },
    });
    await resendAndKeep(ACCOUNT);
    expect(mockTransfer.discardImportDraft).not.toHaveBeenCalled();
    expect(sentImportFor(ACCOUNT)).toBeNull();
    expect(refusedImportFor(ACCOUNT)).toBe('rejected');
    expect(mockTransfer.saveSentImport).toHaveBeenCalledWith({ accountId: ACCOUNT, refused: 'rejected' });
  });
  it('ignores the answers of other commands', async () => {
    mockResend.mockResolvedValue({
      ok: true,
      value: { answers: [{ name: 'food_save_entry', result: { ok: true, value: {} } }] },
    });
    await resendAndKeep(ACCOUNT);
    expect(mockTransfer.discardImportDraft).not.toHaveBeenCalled();
    expect(sentImportFor(ACCOUNT)).toBeNull();
  });
  it('keeps nothing when the report is not ok', async () => {
    mockResend.mockResolvedValue({ ok: false, error: { kind: 'offline' } });
    await resendAndKeep(ACCOUNT);
    expect(sentImportFor(ACCOUNT)).toBeNull();
    expect(mockTransfer.discardImportDraft).not.toHaveBeenCalled();
  });
  it('keeps nothing for an account that signed out while the resend was in flight', async () => {
    mockResend.mockImplementation(async () => {
      clearImportSession(); // the sign-out bumps the session generation
      return answered();
    });
    await resendAndKeep(ACCOUNT);
    expect(sentImportFor(ACCOUNT)).toBeNull();
    expect(mockTransfer.discardImportDraft).not.toHaveBeenCalled();
    expect(mockTransfer.saveSentImport).not.toHaveBeenCalled();
  });
});
