// Task 881: sign-out never waits on the network and the retired client can never touch the next account's session, in
// this tab or another one. The SDK is replaced by a fake that keeps the storage each client was built with.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

type Storage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};
type Listener = (event: string, session: unknown) => void;
type Client = {
  storage: Storage;
  listeners: Set<Listener>;
  auth: {
    signOut: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
    onAuthStateChange: (listener: Listener) => { data: { subscription: { unsubscribe: () => void } } };
  };
};

const clients: Client[] = [];
/** What every client's sign-out does. */
let signOut: (storage: Storage) => Promise<unknown>;

vi.mock('@supabase/supabase-js', () => ({
  createClient: (_url: string, _key: string, options: { auth: { storage: Storage } }) => {
    const { storage } = options.auth;
    const listeners = new Set<Listener>();
    const made: Client = {
      storage,
      listeners,
      auth: {
        signOut: vi.fn(() => signOut(storage)),
        dispose: vi.fn(async () => undefined),
        onAuthStateChange: (listener) => {
          listeners.add(listener);
          return { data: { subscription: { unsubscribe: () => void listeners.delete(listener) } } };
        },
      },
    };
    clients.push(made);
    return { auth: made.auth };
  },
  isAuthApiError: () => false,
}));

type Backend = typeof import('@reps/backend');
let backend: Backend;
const store = new Map<string, string>();
const session = (id: string) => JSON.stringify({ user: { id, email: `${id}@example.test` } });
const never = () => new Promise<never>(() => undefined);
/** The n-th client built (negative counts from the end). */
function built(n: number): Client {
  const client = clients.at(n);
  if (!client) throw new Error('no such client');
  return client;
}

beforeEach(async () => {
  vi.resetModules();
  clients.length = 0;
  store.clear();
  signOut = never;
  backend = await import('@reps/backend');
  backend.configureBackend({
    settings: {
      url: 'https://backend.example.test',
      publishableKey: 'sb_publishable_test',
      basePath: '/REPS/',
      production: false,
      clientBuild: 0,
    },
    sessionStore: {
      get: (key) => store.get(key) ?? null,
      set: (key, value) => void store.set(key, value),
      remove: (key) => void store.delete(key),
    },
    environment: {
      isOnline: () => true,
      launchLocation: () => null,
      replaceLaunchPath: () => undefined,
      redirectUrl: () => null,
    },
  });
  store.set(backend.SESSION_STORAGE_KEY, session('first'));
});

afterEach(() => vi.useRealTimers());

/** Builds the current client by registering a session listener, as the app's session controller does. */
async function listening(notify = vi.fn()) {
  const unsubscribe = backend.onSessionChange(notify);
  await vi.waitFor(() => expect(clients[0]?.listeners.size).toBe(1));
  return { notify, unsubscribe };
}

describe('Task 881 sign-out and a server that does not answer', () => {
  test('removes the session at once and returns when the wait ends', async () => {
    await listening();
    vi.useFakeTimers();
    let done = false;
    const ended = backend.endSession().then(() => {
      done = true;
    });
    expect(store.has(backend.SESSION_STORAGE_KEY)).toBe(false);
    await vi.advanceTimersByTimeAsync(backend.SIGN_OUT_WAIT_MS - 1);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await ended;
    expect(done).toBe(true);
  });

  test('returns as soon as the retired client removed its copy, with the request still open', async () => {
    await listening();
    signOut = (storage) => {
      storage.removeItem(backend.SESSION_STORAGE_KEY);
      return never();
    };
    vi.useFakeTimers();
    await backend.endSession();
    expect(vi.getTimerCount()).toBe(0);
    expect(store.has(backend.SESSION_STORAGE_KEY)).toBe(false);
  });

  test('the retired client keeps its own copy and cannot touch the next account session', async () => {
    await listening();
    signOut = async () => undefined;
    await backend.endSession();
    const retired = built(0).storage;
    expect(retired.getItem(backend.SESSION_STORAGE_KEY)).toBe(session('first'));

    store.set(backend.SESSION_STORAGE_KEY, session('second'));
    retired.setItem(backend.SESSION_STORAGE_KEY, session('first'));
    expect(store.get(backend.SESSION_STORAGE_KEY)).toBe(session('second'));
    retired.removeItem(backend.SESSION_STORAGE_KEY);
    expect(store.get(backend.SESSION_STORAGE_KEY)).toBe(session('second'));
  });

  test('a client built only to revoke never reads or writes the next account session', async () => {
    signOut = async () => undefined;
    await backend.endSession();
    expect(clients).toHaveLength(1);
    store.set(backend.SESSION_STORAGE_KEY, session('second'));
    expect(built(0).storage.getItem(backend.SESSION_STORAGE_KEY)).toBe(session('first'));
    built(0).storage.removeItem(backend.SESSION_STORAGE_KEY);
    expect(store.get(backend.SESSION_STORAGE_KEY)).toBe(session('second'));
  });

  test('the listeners move to a new client, whose empty start is not a session that ended', async () => {
    const { notify } = await listening();
    signOut = async () => undefined;
    await backend.endSession();
    await vi.waitFor(() => expect(built(-1).listeners.size).toBe(1));
    expect(clients).toHaveLength(2);
    expect(built(0).listeners.size).toBe(0);

    const [next] = built(1).listeners;
    if (!next) throw new Error('no listener moved');
    next('INITIAL_SESSION', null);
    expect(notify).not.toHaveBeenCalled();
    next('SIGNED_IN', { user: { id: 'second', email: 's@example.test' }, expires_at: 2_000_000_000 });
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ accountId: 'second' }));
  });

  test('other tabs are told the session is gone even when the request hangs', async () => {
    await listening();
    const otherTab = new BroadcastChannel(backend.SESSION_STORAGE_KEY);
    const heard = new Promise((resolve) => {
      otherTab.onmessage = (message: MessageEvent) => resolve(message.data);
    });
    signOut = (storage) => {
      storage.removeItem(backend.SESSION_STORAGE_KEY);
      return never();
    };
    await backend.endSession();
    await expect(heard).resolves.toEqual({ event: 'SIGNED_OUT', session: null });
    otherTab.close();
  });
});
