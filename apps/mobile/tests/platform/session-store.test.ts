// Task 715 (D-729 catch-up for Task 705, race fix of Task 706): secureSessionStore keeps the session in expo-secure-store
// (QG-12) and hides a removed key at once, even while the asynchronous delete is pending.
const deviceOnly = { keychainAccessible: 6 };

type SecureStoreMock = {
  getItem: jest.Mock<string | null, [string]>;
  setItem: jest.Mock<void, [string, string]>;
  deleteItemAsync: jest.Mock<Promise<void>, [string]>;
};

jest.mock('expo-secure-store', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  deleteItemAsync: jest.fn(),
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
}));

/** A delete the test settles by hand. */
function pendingDelete(): { promise: Promise<void>; resolve: () => void; reject: () => void } {
  let resolve = (): void => undefined;
  let reject = (): void => undefined;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = () => rej(new Error('native failure'));
  });
  return { promise, resolve, reject };
}
const flush = (): Promise<void> => new Promise((done) => setImmediate(done));

/** A fresh module (its in-flight bookkeeping is module state) over a fresh mock. */
function load(): {
  store: typeof import('../../src/platform/session-store.ts').secureSessionStore;
  native: SecureStoreMock;
} {
  jest.resetModules();
  const native = jest.requireMock<SecureStoreMock>('expo-secure-store');
  const { secureSessionStore } = jest.requireActual<typeof import('../../src/platform/session-store.ts')>(
    '../../src/platform/session-store.ts',
  );
  return { store: secureSessionStore, native };
}

describe('secureSessionStore', () => {
  afterEach(() => jest.restoreAllMocks());

  it('reads and writes go to expo-secure-store', async () => {
    const { store, native } = load();
    native.getItem.mockReturnValue('stored');
    expect(store.get('reps-auth')).toBe('stored');
    expect(native.getItem).toHaveBeenCalledWith('reps-auth');
    store.set('reps-auth', 'session-json');
    expect(native.setItem).toHaveBeenCalledWith('reps-auth', 'session-json', deviceOnly);
  });

  it('answers null at once after remove, while the delete is still pending', async () => {
    const { store, native } = load();
    const deletion = pendingDelete();
    native.deleteItemAsync.mockReturnValue(deletion.promise);
    native.getItem.mockReturnValue('still-in-keychain');
    store.remove('k');
    expect(native.deleteItemAsync).toHaveBeenCalledWith('k');
    expect(store.get('k')).toBeNull();
    deletion.resolve();
    await flush();
    native.getItem.mockReturnValue(null);
    expect(store.get('k')).toBeNull();
  });

  it('logs a failed delete by code only and keeps the key hidden', async () => {
    const { store, native } = load();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const deletion = pendingDelete();
    native.deleteItemAsync.mockReturnValue(deletion.promise);
    native.getItem.mockReturnValue('secret-session-value');
    store.remove('k');
    deletion.reject();
    await flush();
    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0]?.[0]);
    expect(line).toContain('secure_store_delete_failed');
    expect(line).not.toContain('secret-session-value');
    expect(line).not.toContain('native failure');
    expect(store.get('k')).toBeNull();
  });

  it('overwrites the item with an empty one when the delete fails, so the next launch has no session', async () => {
    const { store, native } = load();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    native.deleteItemAsync.mockReturnValue(Promise.reject(new Error('native failure')));
    store.remove('k');
    await flush();
    expect(native.setItem).toHaveBeenCalledWith('k', '', deviceOnly);
    const next = load(); // a new run: only the keychain is left
    next.native.getItem.mockReturnValue('');
    expect(next.store.get('k')).toBeNull();
  });

  it('shows the value again after a later set', async () => {
    const { store, native } = load();
    const deletion = pendingDelete();
    native.deleteItemAsync.mockReturnValue(deletion.promise);
    store.remove('k');
    deletion.reject();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await flush();
    expect(store.get('k')).toBeNull();
    store.set('k', 'again');
    expect(native.setItem).toHaveBeenCalledWith('k', 'again', deviceOnly);
    native.getItem.mockReturnValue('again');
    expect(store.get('k')).toBe('again');
  });

  it('writes a set made during a delete only after the delete settles, and is not erased by it', async () => {
    const { store, native } = load();
    const order: string[] = [];
    const deletion = pendingDelete();
    native.deleteItemAsync.mockImplementation(() => deletion.promise.then(() => void order.push('delete settled')));
    native.setItem.mockImplementation((_key, value) => void order.push(`set ${value}`));
    store.remove('k');
    store.set('k', 'new');
    expect(native.setItem).not.toHaveBeenCalled(); // not written while the delete is in flight
    expect(store.get('k')).toBe('new'); // but reads already show the intended value
    deletion.resolve();
    await flush();
    expect(order).toEqual(['delete settled', 'set new']);
    native.getItem.mockReturnValue('new');
    expect(store.get('k')).toBe('new');
  });

  it('a remove after such a set ends removed', async () => {
    const { store, native } = load();
    const first = pendingDelete();
    native.deleteItemAsync.mockReturnValueOnce(first.promise);
    store.remove('k');
    store.set('k', 'new');
    store.remove('k');
    expect(store.get('k')).toBeNull();
    native.getItem.mockReturnValue(null); // what the keychain answers once the delete has run
    first.resolve();
    await flush();
    expect(native.setItem).not.toHaveBeenCalled(); // the dropped set is never written
    expect(native.deleteItemAsync).toHaveBeenCalledTimes(1);
    expect(store.get('k')).toBeNull();
  });
});
