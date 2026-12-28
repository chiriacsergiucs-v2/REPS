// Task 704: registerDeviceStore and the unregistered stores of @reps/device. Each test loads a fresh copy of the package.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

const ACCOUNT = '00000000-0000-4000-8000-000000000001' as AccountId;
const OPERATION = '00000000-0000-4000-8000-000000000002' as OperationId;
const UNAVAILABLE = { ok: false, error: { kind: 'storage_unavailable' } };
const command = {
  accountId: ACCOUNT,
  operationId: OPERATION,
  name: 'n',
  input: null,
  createdAt: '2026-12-10T10:00:00Z' as Instant,
};

type Device = typeof import('@reps/device');
let device: Device;

beforeEach(async () => {
  vi.resetModules();
  device = await import('@reps/device');
});

const draftStores = (d: Device) => [d.draftStore, d.importDraftStore, d.importResultStore, d.layoutStore];

function fakeStore(tag: string): import('@reps/device').DeviceStore {
  const draft = () => ({
    get: vi.fn(async () => ({ ok: true as const, value: null })),
    put: vi.fn(async (d) => ({ ok: true as const, value: d })),
    remove: vi.fn(async () => ({ ok: true as const, value: null })),
  });
  return {
    draftStore: draft(),
    importDraftStore: draft(),
    importResultStore: draft(),
    layoutStore: draft(),
    settingsStore: draft(),
    referenceProfileStore: draft(),
    pendingCommands: {
      put: vi.fn(async (c) => ({ ok: true as const, value: c })),
      remove: vi.fn(async () => ({ ok: true as const, value: null })),
      list: vi.fn(async () => ({ ok: true as const, value: [] })),
    },
    purgeImportRecordsExcept: vi.fn(async () => {
      void tag;
      return { ok: true as const, value: null };
    }),
  };
}

describe('the device port before a registration', () => {
  test('every draft store call answers storage_unavailable', async () => {
    for (const store of draftStores(device)) {
      expect(await store.get(ACCOUNT)).toEqual(UNAVAILABLE);
      expect(await store.put({ accountId: ACCOUNT })).toEqual(UNAVAILABLE);
      expect(await store.remove(ACCOUNT)).toEqual(UNAVAILABLE);
    }
  });

  test('the pending commands and the purge answer storage_unavailable', async () => {
    expect(await device.pendingCommands.put(command)).toEqual(UNAVAILABLE);
    expect(await device.pendingCommands.remove(OPERATION)).toEqual(UNAVAILABLE);
    expect(await device.pendingCommands.list(ACCOUNT)).toEqual(UNAVAILABLE);
    expect(await device.purgeImportRecordsExcept(ACCOUNT)).toEqual(UNAVAILABLE);
    expect(await device.purgeImportRecordsExcept(null)).toEqual(UNAVAILABLE);
  });
});

describe('registerDeviceStore', () => {
  test('each call of the three draft stores (and the layout store) reaches the implementation', async () => {
    const impl = fakeStore('a');
    device.registerDeviceStore(impl);
    const pairs = [
      [device.draftStore, impl.draftStore],
      [device.importDraftStore, impl.importDraftStore],
      [device.importResultStore, impl.importResultStore],
      [device.layoutStore, impl.layoutStore],
    ] as const;
    for (const [exported, own] of pairs) {
      expect(await exported.get(ACCOUNT)).toEqual({ ok: true, value: null });
      expect(await exported.put({ accountId: ACCOUNT })).toEqual({ ok: true, value: { accountId: ACCOUNT } });
      expect(await exported.remove(ACCOUNT)).toEqual({ ok: true, value: null });
      expect(own.get).toHaveBeenCalledWith(ACCOUNT);
      expect(own.put).toHaveBeenCalledWith({ accountId: ACCOUNT });
      expect(own.remove).toHaveBeenCalledWith(ACCOUNT);
    }
  });

  test('the pending commands and the purge reach the implementation', async () => {
    const impl = fakeStore('b');
    device.registerDeviceStore(impl);
    expect(await device.pendingCommands.put(command)).toEqual({ ok: true, value: command });
    expect(await device.pendingCommands.remove(OPERATION)).toEqual({ ok: true, value: null });
    expect(await device.pendingCommands.list(ACCOUNT)).toEqual({ ok: true, value: [] });
    expect(await device.purgeImportRecordsExcept(ACCOUNT)).toEqual({ ok: true, value: null });
    expect(await device.purgeImportRecordsExcept(null)).toEqual({ ok: true, value: null });
    expect(impl.pendingCommands.put).toHaveBeenCalledWith(command);
    expect(impl.pendingCommands.remove).toHaveBeenCalledWith(OPERATION);
    expect(impl.pendingCommands.list).toHaveBeenCalledWith(ACCOUNT);
    expect(impl.purgeImportRecordsExcept).toHaveBeenNthCalledWith(1, ACCOUNT);
    expect(impl.purgeImportRecordsExcept).toHaveBeenNthCalledWith(2, null);
  });

  test('a store imported before the registration reaches the implementation after it', async () => {
    const early = device.draftStore;
    device.registerDeviceStore(fakeStore('c'));
    expect(await early.get(ACCOUNT)).toEqual({ ok: true, value: null });
  });

  test('a later registration replaces the earlier one', async () => {
    const first = fakeStore('first');
    const second = fakeStore('second');
    device.registerDeviceStore(first);
    device.registerDeviceStore(second);
    await device.draftStore.get(ACCOUNT);
    await device.purgeImportRecordsExcept(ACCOUNT);
    expect(first.draftStore.get).not.toHaveBeenCalled();
    expect(second.draftStore.get).toHaveBeenCalledTimes(1);
    expect(first.purgeImportRecordsExcept).not.toHaveBeenCalled();
    expect(second.purgeImportRecordsExcept).toHaveBeenCalledTimes(1);
  });
});
