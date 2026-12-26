// Audit batch B011, P1-40 (data half): a definitively refused import keeps the same-device draft, and a refused resend
// at launch keeps the draft too and records the refusal for SCR-050.
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { resendAndKeep } from '../../apps/web/src/app/services.tsx';
import {
  clearImportSession,
  refusedImportFor,
  transferData,
  type ImportDraft,
} from '../../apps/web/src/domains/transfer/index.ts';
import { pendingCommands } from '@reps/device';
import { closeDeviceStore } from '../../apps/web/src/platform/device-store/index.ts';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const draft: ImportDraft = {
  accountId: A,
  file: { name: 'a.csv', text: 'x', fingerprint: 'f' },
  format: { delimiter: 'comma', dateOrder: 'dmy', decimalMark: 'point' },
  mapping: {
    date: null,
    exercise: null,
    load: null,
    reps: null,
    unitSource: null,
    unitColumn: null,
    unitFixed: null,
    setOrder: null,
    session: null,
  },
  links: {},
  fixes: {},
};

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});
afterEach(async () => {
  clearImportSession();
  await closeDeviceStore();
});

const refusing = (kind: string) => async () => ({
  kind: 'answer' as const,
  body: { ok: false, error: { kind } },
});

describe('P1-40 a refused import', () => {
  test('refused when sent: the draft stays and nothing is left pending', async () => {
    await transferData.saveImportDraft(draft);
    const options = { operationId: 'op-1' as OperationId, accountId: A, send: refusing('consent_required') };
    const sent = await transferData.importWorkouts({} as never, options);
    expect(!sent.ok && sent.error.kind).toBe('consent_required');
    expect(await transferData.readImportDraft(A)).toEqual({ ok: true, value: draft });
    expect(await pendingCommands.list(A)).toEqual({ ok: true, value: [] });
  });

  test.each([
    ['consent_required', 'consent'],
    ['invalid', 'rejected'],
  ] as const)('refused when resent (%s): the draft stays and the refusal is kept', async (kind, refused) => {
    await transferData.saveImportDraft(draft);
    await pendingCommands.put({
      accountId: A,
      operationId: 'op-2' as OperationId,
      name: 'transfer_import_batch',
      input: {},
      createdAt: '2026-12-08T10:00:00.000Z' as Instant,
    });
    await resendAndKeep(A, refusing(kind));
    await new Promise((resolve) => setTimeout(resolve, 20)); // the record is not awaited by the resend
    expect(refusedImportFor(A)).toBe(refused);
    expect(await transferData.readSentImport(A)).toEqual({ ok: true, value: { accountId: A, refused } });
    expect(await transferData.readImportDraft(A)).toEqual({ ok: true, value: draft });
  });
});
