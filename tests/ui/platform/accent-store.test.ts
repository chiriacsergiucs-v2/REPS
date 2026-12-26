// Task 229 (F-124): the accent is kept per account in the web device store (IndexedDB v5). Fake IndexedDB, real port.
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { draftStore, settingsStore } from '@reps/device';
import type { AccountId } from '@reps/shared/ids';
import {
  applyAccent,
  readAccent,
  restoreAccent,
  saveAccent,
} from '../../../apps/web/src/platform/appearance/index.ts';
import { closeDeviceStore, DB_NAME, STORES } from '../../../apps/web/src/platform/device-store/index.ts';

const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const B = 'bbbbbbbb-0000-4000-8000-000000000002' as AccountId;

/** Waits until a read issued after the restore's own has answered. */
async function settled(account: AccountId): Promise<void> {
  await settingsStore.get(account);
  await new Promise((resolve) => setTimeout(resolve, 20));
}

async function stored(account: AccountId, accent: string): Promise<void> {
  await vi.waitFor(async () =>
    expect(await settingsStore.get(account)).toEqual({ ok: true, value: { accountId: account, accent } }),
  );
}

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});
afterEach(async () => {
  await closeDeviceStore();
  delete document.documentElement.dataset.accent;
});

describe('Task 229 accent per account', () => {
  test('the upgrade from version 4 keeps a workout draft and takes the accent', async () => {
    const v4 = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open(DB_NAME, 4);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore(STORES.drafts, { keyPath: 'accountId' });
        const pending = db.createObjectStore(STORES.pending, { keyPath: 'operationId' });
        pending.createIndex('accountId', 'accountId', { unique: false });
        for (const name of [STORES.importDrafts, STORES.importResults, STORES.layouts])
          db.createObjectStore(name, { keyPath: 'accountId' });
      };
      request.onsuccess = () => resolve(request.result);
    });
    await new Promise<void>((resolve) => {
      const tx = v4.transaction(STORES.drafts, 'readwrite');
      tx.objectStore(STORES.drafts).put({ accountId: A, sets: [] });
      tx.oncomplete = () => resolve();
    });
    v4.close();
    saveAccent(A, 'fresh');
    await stored(A, 'fresh');
    expect(await draftStore.get(A)).toEqual({ ok: true, value: { accountId: A, sets: [] } });
  });

  test('a kept accent is shown again after a reload', async () => {
    saveAccent(A, 'fresh');
    await stored(A, 'fresh');
    await closeDeviceStore();
    delete document.documentElement.dataset.accent;
    restoreAccent(A);
    await vi.waitFor(() => expect(readAccent()).toBe('fresh'));
  });

  test('another account, or nobody signed in, gets brand', async () => {
    saveAccent(A, 'accent');
    await stored(A, 'accent');
    applyAccent('accent');
    restoreAccent(B);
    await settled(B);
    expect(readAccent()).toBe('brand');
    applyAccent('accent');
    restoreAccent(null);
    expect(readAccent()).toBe('brand');
  });

  test('a choice made while the read runs wins', async () => {
    saveAccent(A, 'fresh');
    await stored(A, 'fresh');
    restoreAccent(A);
    applyAccent('accent');
    await settled(A);
    expect(readAccent()).toBe('accent');
  });

  test('a cancelled restore applies nothing', async () => {
    saveAccent(A, 'fresh');
    await stored(A, 'fresh');
    const cancel = restoreAccent(A);
    cancel();
    await settled(A);
    expect(readAccent()).toBe('brand');
  });
});
