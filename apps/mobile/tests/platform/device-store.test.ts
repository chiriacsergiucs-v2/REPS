// Task 715 (D-729 catch-up for Task 705): nativeDeviceStore, the AsyncStorage adapter of the @reps/device port, with the
// same cases as the IndexedDB adapter's T-082 tests, on an in-memory AsyncStorage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PendingCommand, StoredDraft } from '@reps/device';
import type { AccountId, OperationId } from '@reps/shared/ids';
import { nativeDeviceStore, STORES } from '../../src/platform/device-store.ts';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const A = '11111111-1111-4111-8111-111111111111' as AccountId;
const B = '22222222-2222-4222-8222-222222222222' as AccountId;
const op = (n: number): OperationId => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}` as OperationId;
const key = (store: string, account: AccountId): string => `reps:device:v1:${store}:${account}`;
type Draft = StoredDraft & { note: string };
const draft = (accountId: AccountId, note = 'n'): Draft => ({ accountId, note });
const parseDraft = (raw: Record<string, unknown>): Draft | null =>
  typeof raw.note === 'string' ? (raw as unknown as Draft) : null;
const command = (accountId: AccountId, operationId: OperationId, createdAt: string): PendingCommand => ({
  accountId,
  operationId,
  name: 'save',
  input: { a: 1 },
  createdAt: createdAt as PendingCommand['createdAt'],
});

// The in-memory mock's own implementations, put back after a test made them fail.
const methods = ['getItem', 'setItem', 'removeItem', 'getAllKeys'] as const;
const originals = methods.map((name) => [name, jest.mocked(AsyncStorage[name]).getMockImplementation()] as const);

beforeEach(async () => {
  for (const [name, impl] of originals) if (impl) jest.mocked(AsyncStorage[name]).mockImplementation(impl as never);
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

describe('nativeDeviceStore drafts', () => {
  it('round-trips a stored draft under a key scoped by store and account', async () => {
    const put = await nativeDeviceStore.draftStore.put(draft(A, 'one'));
    expect(put).toEqual({ ok: true, value: draft(A, 'one') });
    expect(await AsyncStorage.getItem(key(STORES.drafts, A))).toBe(JSON.stringify(draft(A, 'one')));
    expect(await nativeDeviceStore.draftStore.get(A, parseDraft)).toEqual({ ok: true, value: draft(A, 'one') });
    expect(await nativeDeviceStore.draftStore.get(B, parseDraft)).toEqual({ ok: true, value: null });
  });

  it('keeps the three draft stores apart', async () => {
    await nativeDeviceStore.importDraftStore.put(draft(A, 'import'));
    expect(await nativeDeviceStore.draftStore.get(A)).toEqual({ ok: true, value: null });
    expect(await nativeDeviceStore.importResultStore.get(A)).toEqual({ ok: true, value: null });
  });

  it('remove deletes the record', async () => {
    await nativeDeviceStore.draftStore.put(draft(A));
    expect(await nativeDeviceStore.draftStore.remove(A)).toEqual({ ok: true, value: null });
    expect(await nativeDeviceStore.draftStore.get(A)).toEqual({ ok: true, value: null });
  });

  it.each([
    ['not JSON', '{oops'],
    ['not an object', '42'],
    ['another account', JSON.stringify(draft(B))],
  ])('a value that is %s is unreadable with its raw value, and stays stored', async (_label, stored) => {
    await AsyncStorage.setItem(key(STORES.drafts, A), stored);
    const got = await nativeDeviceStore.draftStore.get(A);
    expect(got.ok).toBe(false);
    if (got.ok || got.error.kind !== 'unreadable') throw new Error('expected unreadable');
    expect(got.error.raw).toEqual(typeof got.error.raw === 'string' ? stored : JSON.parse(stored));
    expect(await AsyncStorage.getItem(key(STORES.drafts, A))).toBe(stored);
  });

  it('a record the owner parse refuses is unreadable and stays stored', async () => {
    const stored = JSON.stringify({ accountId: A, other: 1 });
    await AsyncStorage.setItem(key(STORES.drafts, A), stored);
    const got = await nativeDeviceStore.draftStore.get(A, parseDraft);
    expect(got).toEqual({ ok: false, error: { kind: 'unreadable', raw: { accountId: A, other: 1 } } });
    expect(await AsyncStorage.getItem(key(STORES.drafts, A))).toBe(stored);
  });

  it('a failing storage is storage_unavailable for every method', async () => {
    const down = new Error('disk');
    for (const name of methods) jest.mocked(AsyncStorage[name]).mockRejectedValue(down);
    const unavailable = { ok: false, error: { kind: 'storage_unavailable' } };
    expect(await nativeDeviceStore.draftStore.get(A)).toEqual(unavailable);
    expect(await nativeDeviceStore.draftStore.put(draft(A))).toEqual(unavailable);
    expect(await nativeDeviceStore.draftStore.remove(A)).toEqual(unavailable);
    expect(await nativeDeviceStore.pendingCommands.put(command(A, op(1), '2026-12-17T10:00:00Z'))).toEqual(unavailable);
    expect(await nativeDeviceStore.pendingCommands.list(A)).toEqual(unavailable);
    expect(await nativeDeviceStore.pendingCommands.remove(op(1))).toEqual(unavailable);
    expect(await nativeDeviceStore.purgeImportRecordsExcept(A)).toEqual(unavailable);
  });
});

describe('nativeDeviceStore pending commands', () => {
  it('lists the account’s commands oldest first, never another account’s', async () => {
    await nativeDeviceStore.pendingCommands.put(command(A, op(2), '2026-12-17T10:02:00Z'));
    await nativeDeviceStore.pendingCommands.put(command(A, op(1), '2026-12-17T10:01:00Z'));
    await nativeDeviceStore.pendingCommands.put(command(B, op(3), '2026-12-17T10:00:00Z'));
    const listed = await nativeDeviceStore.pendingCommands.list(A);
    expect(listed.ok && listed.value.map((c) => c.operationId)).toEqual([op(1), op(2)]);
  });

  it('skips an unreadable record and keeps it on the device', async () => {
    await nativeDeviceStore.pendingCommands.put(command(A, op(1), '2026-12-17T10:01:00Z'));
    const badKey = `reps:device:v1:${STORES.pending}:${A}:${op(9)}`;
    await AsyncStorage.setItem(badKey, 'not json');
    await AsyncStorage.setItem(`reps:device:v1:${STORES.pending}:${A}:${op(8)}`, JSON.stringify({ accountId: A }));
    const listed = await nativeDeviceStore.pendingCommands.list(A);
    expect(listed.ok && listed.value.map((c) => c.operationId)).toEqual([op(1)]);
    expect(await AsyncStorage.getItem(badKey)).toBe('not json');
  });

  it('remove finds a command by operation id and leaves the others', async () => {
    await nativeDeviceStore.pendingCommands.put(command(A, op(1), '2026-12-17T10:01:00Z'));
    await nativeDeviceStore.pendingCommands.put(command(A, op(2), '2026-12-17T10:02:00Z'));
    expect(await nativeDeviceStore.pendingCommands.remove(op(1))).toEqual({ ok: true, value: null });
    const listed = await nativeDeviceStore.pendingCommands.list(A);
    expect(listed.ok && listed.value.map((c) => c.operationId)).toEqual([op(2)]);
  });
});

describe('nativeDeviceStore purgeImportRecordsExcept', () => {
  it('keeps only the named account’s import draft and result', async () => {
    for (const store of [STORES.importDrafts, STORES.importResults])
      for (const account of [A, B]) await AsyncStorage.setItem(key(store, account), JSON.stringify(draft(account)));
    await AsyncStorage.setItem(key(STORES.drafts, B), JSON.stringify(draft(B)));
    expect(await nativeDeviceStore.purgeImportRecordsExcept(A)).toEqual({ ok: true, value: null });
    expect((await AsyncStorage.getAllKeys()).slice().sort()).toEqual(
      [
        key(STORES.importDrafts, A),
        key(STORES.importResults, A),
        key(STORES.drafts, B), // a workout draft is not an import record
      ].sort(),
    );
  });

  it('deletes every import record when nobody is signed in, without reading any', async () => {
    await AsyncStorage.setItem(key(STORES.importDrafts, A), '{not json');
    const read = jest.mocked(AsyncStorage.getItem);
    expect(await nativeDeviceStore.purgeImportRecordsExcept(null)).toEqual({ ok: true, value: null });
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
    expect(read).not.toHaveBeenCalled();
  });
});
