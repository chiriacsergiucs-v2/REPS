// Audit P1-61: a device-store connection closed by the browser is opened again by the next call.
import { IDBDatabase as FakeIDBDatabase, IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { draftStore } from '@reps/device';
import type { AccountId } from '@reps/shared/ids';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';

const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});
afterEach(async () => {
  await closeDeviceStore();
  vi.restoreAllMocks();
});

describe('closed device-store connection', () => {
  test('after the close event the next read and write use a new connection', async () => {
    const used: IDBDatabase[] = [];
    const original = FakeIDBDatabase.prototype.transaction;
    vi.spyOn(FakeIDBDatabase.prototype, 'transaction').mockImplementation(function (
      this: IDBDatabase,
      ...args: Parameters<IDBDatabase['transaction']>
    ) {
      used.push(this);
      return original.apply(this, args);
    });
    await draftStore.put({ accountId: A });
    const first = used[0] as IDBDatabase;
    first.close();
    first.onclose?.(new Event('close'));
    expect(await draftStore.get(A)).toEqual({ ok: true, value: { accountId: A } });
    expect((await draftStore.put({ accountId: A })).ok).toBe(true);
    expect(used.at(-1)).not.toBe(first);
  });
});
