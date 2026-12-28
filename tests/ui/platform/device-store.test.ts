// Device store (WP-025; C-PL-03, C-PL-04; ADR-010, D-419, D-427, D-429) with a fake IndexedDB (M-idb, S2).
// T-082 (BR-021): a draft write resolves only once it is durably on the device, so "Salvat pe acest dispozitiv" never
// precedes the write. T-202 (D-715): the upgrade from version 1 keeps a draft and a pending command (D-453) and adds
// the later stores, the dashboard layouts of version 4 included (F-098, Task 758).
// An unreadable record is returned with its raw value and kept.
import { IDBDatabase as FakeIDBDatabase, IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  draftStore,
  importDraftStore,
  importResultStore,
  layoutStore,
  pendingCommands,
  purgeImportRecordsExcept,
} from '@reps/device';
import { closeDeviceStore, DB_NAME, DB_VERSION, STORES } from '../../../apps/web/src/platform/device-store/index.ts';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const B = 'bbbbbbbb-0000-4000-8000-000000000002' as AccountId;
type Draft = { accountId: AccountId; sets: { load: string; unit: 'kg'; reps: number }[] };

/** Reads a record through a separate connection, as a relaunched app would. */
async function readRaw(store: string, key: string): Promise<unknown> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const value = await new Promise<unknown>((resolve) => {
    const request = db.transaction(store, 'readonly').objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result);
  });
  db.close();
  return value;
}

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});
afterEach(async () => {
  await closeDeviceStore();
  vi.restoreAllMocks();
});

describe('T-082 durable draft writes', () => {
  test('T-082 put resolves only after its transaction completed with strict durability; a relaunch reads it', async () => {
    const order: string[] = [];
    const original = FakeIDBDatabase.prototype.transaction;
    const transaction = vi.spyOn(FakeIDBDatabase.prototype, 'transaction').mockImplementation(function (
      this: IDBDatabase,
      ...args: Parameters<IDBDatabase['transaction']>
    ) {
      const tx = original.apply(this, args);
      if (args[1] === 'readwrite') tx.addEventListener('complete', () => order.push('complete'));
      return tx;
    });
    const draft: Draft = { accountId: A, sets: [{ load: '30', unit: 'kg', reps: 8 }] };
    const written = draftStore.put(draft).then((r) => {
      order.push('resolved');
      return r;
    });
    expect(order).toEqual([]);
    expect(await written).toEqual({ ok: true, value: draft });
    expect(order).toEqual(['complete', 'resolved']);
    const readWrite = transaction.mock.calls.find((call) => call[1] === 'readwrite');
    expect(readWrite?.[2]).toEqual({ durability: 'strict' });
    await closeDeviceStore();
    expect(await readRaw(STORES.drafts, A)).toEqual(draft);
    expect(await draftStore.get<Draft>(A)).toEqual({ ok: true, value: draft });
  });

  test('T-082 each saved set is a full replace of the account record, in order, with its unit (BR-021)', async () => {
    await draftStore.put<Draft>({ accountId: A, sets: [{ load: '30', unit: 'kg', reps: 8 }] });
    await draftStore.put<Draft>({
      accountId: A,
      sets: [
        { load: '30', unit: 'kg', reps: 8 },
        { load: '30', unit: 'kg', reps: 10 },
      ],
    });
    await closeDeviceStore();
    const read = await draftStore.get<Draft>(A);
    expect(read.ok && read.value?.sets.map((s) => `${s.load} ${s.unit} × ${s.reps}`)).toEqual([
      '30 kg × 8',
      '30 kg × 10',
    ]);
  });

  test('T-082 without device storage the write answers storage_unavailable, so nothing claims "saved"', async () => {
    Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: undefined });
    await closeDeviceStore();
    expect(await draftStore.put<Draft>({ accountId: A, sets: [] })).toEqual({
      ok: false,
      error: { kind: 'storage_unavailable' },
    });
  });

  test('T-082 persistent storage is requested on the first write only (D-429)', async () => {
    const persist = vi.fn(async () => true);
    Object.defineProperty(navigator, 'storage', { configurable: true, value: { persist } });
    vi.resetModules();
    const fresh = await import('../../../apps/web/src/platform/device-store/index.ts');
    const port = await import('@reps/device');
    await port.draftStore.put<Draft>({ accountId: A, sets: [] });
    await port.pendingCommands.put({
      accountId: A,
      operationId: 'cccccccc-0000-4000-8000-000000000003' as OperationId,
      name: 'identity_update_display_name',
      input: {},
      createdAt: '2026-12-08T10:00:00.000Z' as Instant,
    });
    await fresh.closeDeviceStore();
    expect(persist).toHaveBeenCalledTimes(1);
  });
});

describe('C-PL-03 account scoping and unreadable records', () => {
  test('C-PL-03 a draft of another account is not returned (F-019 E2)', async () => {
    await draftStore.put<Draft>({ accountId: A, sets: [] });
    expect(await draftStore.get<Draft>(B)).toEqual({ ok: true, value: null });
  });

  test('C-PL-03 an unreadable record comes back with its raw value and stays on the device', async () => {
    await draftStore.put({ accountId: A, sets: 'not a list' } as unknown as Draft);
    const parse = (raw: Record<string, unknown>) => (Array.isArray(raw.sets) ? (raw as Draft) : null);
    const read = await draftStore.get<Draft>(A, parse);
    expect(read).toEqual({ ok: false, error: { kind: 'unreadable', raw: { accountId: A, sets: 'not a list' } } });
    await closeDeviceStore();
    expect(await readRaw(STORES.drafts, A)).toEqual({ accountId: A, sets: 'not a list' });
  });

  test('C-PL-03 remove deletes only the account record (explicit discard)', async () => {
    await draftStore.put<Draft>({ accountId: A, sets: [] });
    await draftStore.put<Draft>({ accountId: B, sets: [] });
    expect(await draftStore.remove(A)).toEqual({ ok: true, value: null });
    expect(await draftStore.get<Draft>(A)).toEqual({ ok: true, value: null });
    expect((await draftStore.get<Draft>(B)).ok).toBe(true);
  });
});

// Audit fc4 B6 (ARC): a record without its creation time cannot be ordered for a resend, so it is not listed.
describe('a pending command without createdAt', () => {
  test('is not listed, and the complete one beside it is', async () => {
    const complete = {
      accountId: A,
      operationId: 'cccccccc-0000-4000-8000-000000000004' as OperationId,
      name: 'identity_update_display_name',
      input: {},
      createdAt: '2026-12-08T10:00:00.000Z' as Instant,
    };
    const partial = { ...complete, operationId: 'cccccccc-0000-4000-8000-000000000005', createdAt: undefined };
    await pendingCommands.put(complete);
    await pendingCommands.put(partial as never);
    const listed = await pendingCommands.list(A);
    expect(listed.ok && listed.value.map((c) => c.operationId)).toEqual([complete.operationId]);
  });
});

describe('T-202 device-storage schema upgrade', () => {
  test('T-202 a version-1 database with a workout draft and a pending command opens at version 6 with both intact (D-715, D-453, D-472, Task 758)', async () => {
    expect(DB_VERSION).toBe(6);
    // The version-1 layout as WP-025 created it, written by a separate connection (the app before this update).
    const v1 = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(STORES.drafts, { keyPath: 'accountId' });
        const pending = request.result.createObjectStore(STORES.pending, { keyPath: 'operationId' });
        pending.createIndex('accountId', 'accountId', { unique: false });
      };
      request.onsuccess = () => resolve(request.result);
    });
    await new Promise<void>((resolve) => {
      const tx = v1.transaction([STORES.drafts, STORES.pending], 'readwrite');
      tx.objectStore(STORES.drafts).put({ accountId: A, sets: [] });
      tx.objectStore(STORES.pending).put({ accountId: A, operationId: 'op-1', name: 'x', input: {}, createdAt: 't' });
      tx.oncomplete = () => resolve();
    });
    v1.close();
    expect(await draftStore.get<Draft>(A)).toEqual({ ok: true, value: { accountId: A, sets: [] } });
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open(DB_NAME);
      request.onsuccess = () => resolve(request.result);
    });
    expect(db.version).toBe(6);
    expect([...db.objectStoreNames].sort()).toEqual(
      [
        STORES.pending,
        STORES.drafts,
        STORES.importDrafts,
        STORES.importResults,
        STORES.layouts,
        STORES.settings,
        STORES.referenceProfiles,
      ].sort(),
    );
    db.close();
    expect(await importDraftStore.get(A)).toEqual({ ok: true, value: null });
    expect(await importResultStore.get(A)).toEqual({ ok: true, value: null });
    expect(await layoutStore.get(A)).toEqual({ ok: true, value: null });
  });
});

describe('G-075 import draft store (D-453)', () => {
  type ImportDraftRecord = { accountId: AccountId; file: string };

  test('one record per account, a full replace, removed on request, and not mixed with the workout draft', async () => {
    await importDraftStore.put<ImportDraftRecord>({ accountId: A, file: 'one' });
    await importDraftStore.put<ImportDraftRecord>({ accountId: A, file: 'two' });
    await importDraftStore.put<ImportDraftRecord>({ accountId: B, file: 'b' });
    expect(await importDraftStore.get<ImportDraftRecord>(A)).toEqual({
      ok: true,
      value: { accountId: A, file: 'two' },
    });
    expect(await draftStore.get(A)).toEqual({ ok: true, value: null });
    expect(await importDraftStore.remove(A)).toEqual({ ok: true, value: null });
    expect(await importDraftStore.get(A)).toEqual({ ok: true, value: null });
    expect((await importDraftStore.get(B)).ok).toBe(true);
  });

  test("a record the owner's reader cannot read is returned as unreadable and kept", async () => {
    await importDraftStore.put({ accountId: A, file: 7 } as never);
    const parse = (raw: Record<string, unknown>) =>
      typeof raw.file === 'string' ? ({ accountId: A, file: raw.file } as ImportDraftRecord) : null;
    expect(await importDraftStore.get<ImportDraftRecord>(A, parse)).toEqual({
      ok: false,
      error: { kind: 'unreadable', raw: { accountId: A, file: 7 } },
    });
    expect(await readRaw(STORES.importDrafts, A)).toEqual({ accountId: A, file: 7 });
  });

  test('without IndexedDB a write is storage_unavailable', async () => {
    Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: undefined });
    await closeDeviceStore();
    expect(await importDraftStore.put({ accountId: A })).toEqual({ ok: false, error: { kind: 'storage_unavailable' } });
  });
});

describe('G-133 import records of an account that is no longer signed in (D-472)', () => {
  test('the purge keeps the signed-in account and removes every other account in both import stores', async () => {
    await importDraftStore.put({ accountId: A, file: 'a' } as never);
    await importDraftStore.put({ accountId: B, file: 'b' } as never);
    await importResultStore.put({ accountId: A, summary: 1 } as never);
    await importResultStore.put({ accountId: B, summary: 2 } as never);
    await draftStore.put<Draft>({ accountId: B, sets: [] });
    expect(await purgeImportRecordsExcept(A)).toEqual({ ok: true, value: null });
    expect((await importDraftStore.get(A)).ok).toBe(true);
    expect(await readRaw(STORES.importDrafts, B)).toBeUndefined();
    expect(await readRaw(STORES.importResults, B)).toBeUndefined();
    expect(await readRaw(STORES.importResults, A)).toEqual({ accountId: A, summary: 1 });
    // The workout draft is never touched (ADR-010).
    expect((await draftStore.get<Draft>(B)).ok).toBe(true);
  });

  test('with nobody signed in every import record goes', async () => {
    await importDraftStore.put({ accountId: A, file: 'a' } as never);
    await importResultStore.put({ accountId: A, summary: 1 } as never);
    await purgeImportRecordsExcept(null);
    expect(await readRaw(STORES.importDrafts, A)).toBeUndefined();
    expect(await readRaw(STORES.importResults, A)).toBeUndefined();
  });
});
