// G-075 (D-453; C-PL-04, D-427): the import draft in the real device store (fake IndexedDB). Sending the import takes
// the draft with it; a resent import that is answered is reported to SCR-054 and also drops the draft; a pending
// command of another kind leaves it alone.
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { setupPlatform, webEnvironment, webSessionStore } from '../../apps/web/src/platform/setup.ts';
import { configureBackend } from '@reps/backend';
import { resendAndKeep } from '../../apps/web/src/app/services.tsx';
import { transferData, type ImportDraft } from '../../apps/web/src/domains/transfer/index.ts';
import { clearImportSession } from '../../apps/web/src/domains/transfer/index.ts';
import { importDraftStore, pendingCommands } from '@reps/device';
import { closeDeviceStore } from '../../apps/web/src/platform/device-store/index.ts';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

// A configured backend whose requests are lost on the way (status 0): the command answers `unconfirmed`.
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { stopAutoRefresh: async () => undefined },
    rpc: () => ({ abortSignal: async () => ({ data: null, error: { message: 'lost' }, status: 0 }) }),
  }),
  isAuthApiError: () => false,
}));

/** For the one test that needs a send: elsewhere the build stays unconfigured, so resends need no session. */
const configureLostBackend = () =>
  configureBackend({
    settings: {
      url: 'https://backend.example.test',
      publishableKey: 'sb_publishable_test',
      basePath: '/REPS/',
      production: false,
      clientBuild: 0,
    },
    sessionStore: webSessionStore,
    environment: webEnvironment,
  });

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
  setupPlatform();
  await closeDeviceStore();
});

describe('G-075 import draft in the data layer', () => {
  test('save then read returns the draft; the owner reader accepts what it wrote', async () => {
    expect((await transferData.saveImportDraft(draft)).ok).toBe(true);
    expect(await transferData.readImportDraft(A)).toEqual({ ok: true, value: draft });
  });

  test('a record the reader cannot read comes back unreadable and stays on the device', async () => {
    await importDraftStore.put({ accountId: A, file: 'not a file' } as never);
    const read = await transferData.readImportDraft(A);
    expect(read.ok).toBe(false);
    expect((await importDraftStore.get(A)).ok).toBe(true);
  });

  test('sending the import (command recorded, answer unconfirmed) removes the draft', async () => {
    configureLostBackend();
    await transferData.saveImportDraft(draft);
    const sent = await transferData.importWorkouts({} as never, { operationId: 'op-1' as OperationId, accountId: A });
    expect(sent.ok).toBe(false); // the request is lost: nothing is answered
    expect(await transferData.readImportDraft(A)).toEqual({ ok: true, value: null });
    const pending = await pendingCommands.list(A);
    expect(pending.ok && pending.value.map((c) => c.name)).toEqual(['transfer_import_batch']);
  });

  test('offline, nothing is sent and the draft stays', async () => {
    await transferData.saveImportDraft(draft);
    vi.stubGlobal('navigator', { onLine: false });
    const sent = await transferData.importWorkouts({} as never, { operationId: 'op-3' as OperationId, accountId: A });
    vi.unstubAllGlobals();
    expect(!sent.ok && sent.error.kind).toBe('offline');
    expect(await transferData.readImportDraft(A)).toEqual({ ok: true, value: draft });
  });

  test('an import resent at launch and answered drops the draft and is reported; another command leaves it', async () => {
    await transferData.saveImportDraft(draft);
    const base = { accountId: A, input: {}, createdAt: '2026-12-08T10:00:00.000Z' as Instant };
    await pendingCommands.put({ ...base, operationId: 'op-2' as OperationId, name: 'food_save_entry' });
    const answered = await resendAndKeep(A, async (name) => ({
      kind: 'answer',
      body: name === 'transfer_import_batch' ? { ok: true, value: { importedCount: 3 } } : { ok: true, value: 1 },
    }));
    expect((answered as { ok: boolean }).ok).toBe(true);
    // The food command alone does not touch the draft.
    expect(await transferData.readImportDraft(A)).toEqual({ ok: true, value: draft });
    await pendingCommands.put({ ...base, operationId: 'op-3' as OperationId, name: 'transfer_import_batch' });
    const report = await resendAndKeep(A, async () => ({
      kind: 'answer',
      body: { ok: true, value: { importedCount: 3 } },
    }));
    expect((report as { value: { answers: { name: string }[] } }).value.answers.map((a) => a.name)).toEqual([
      'transfer_import_batch',
    ]);
    await new Promise((resolve) => setTimeout(resolve, 20)); // the discard is not awaited by the resend
    expect(await transferData.readImportDraft(A)).toEqual({ ok: true, value: null });
  });
  test('G-133 a full result of an import resent at launch is kept on the device until seen; a partial one is not kept', async () => {
    const base = { accountId: A, input: {}, createdAt: '2026-12-08T10:00:00.000Z' as Instant };
    const summary = {
      batchId: 'bbbbbbbb-0000-4000-8000-000000000001',
      rowCount: 4,
      importedCount: 3,
      duplicateCount: 1,
      possibleDuplicateSkippedCount: 0,
      unresolvedCount: 0,
      needsConfirmationCount: 0,
      sessionIds: ['cccccccc-0000-4000-8000-000000000001'],
      unresolvedLabels: [],
    };
    await pendingCommands.put({ ...base, operationId: 'op-4' as OperationId, name: 'transfer_import_batch' });
    await resendAndKeep(A, async () => ({ kind: 'answer', body: { ok: true, value: summary } }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(await transferData.readSentImport(A)).toEqual({ ok: true, value: { accountId: A, summary } });
    await transferData.discardSentImport(A);
    expect(await transferData.readSentImport(A)).toEqual({ ok: true, value: null });
    await pendingCommands.put({ ...base, operationId: 'op-5' as OperationId, name: 'transfer_import_batch' });
    await resendAndKeep(A, async () => ({ kind: 'answer', body: { ok: true, value: { importedCount: 3 } } }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(await transferData.readSentImport(A)).toEqual({ ok: true, value: null });
  });

  test('P3-10 a sign-out while the resend runs keeps no result for the account that left', async () => {
    const base = { accountId: A, input: {}, createdAt: '2026-12-08T10:00:00.000Z' as Instant };
    await transferData.saveImportDraft(draft);
    await pendingCommands.put({ ...base, operationId: 'op-6' as OperationId, name: 'transfer_import_batch' });
    await resendAndKeep(A, async () => {
      clearImportSession();
      return { kind: 'answer', body: { ok: true, value: { importedCount: 3 } } };
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(await transferData.readSentImport(A)).toEqual({ ok: true, value: null });
    expect(await transferData.readImportDraft(A)).toEqual({ ok: true, value: draft });
  });
});
