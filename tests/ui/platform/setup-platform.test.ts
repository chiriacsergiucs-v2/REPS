// `setupPlatform` in apps/web/src/platform/setup.ts (Task 704, ADR-032): with sign-in link tokens in the jsdom address,
// `setupPlatform()` removes them from the address and the door adopts the session; the device store it registers is the
// IndexedDB one (a fake IndexedDB here). The backend settings come from a mocked config.ts (a configured build) and the
// SDK is replaced by a fake, so no request leaves.
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId } from '@reps/shared/ids';

const auth = {
  signInWithOtp: vi.fn(async () => ({ error: null })),
  setSession: vi.fn(async ({ access_token }: { access_token: string }) => ({
    data: { session: { user: { id: 'acc-1', email: 'a@example.test' }, expires_at: 2_000_000_000, access_token } },
    error: null,
  })),
  getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
  stopAutoRefresh: vi.fn(async () => undefined),
};
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth }), isAuthApiError: () => false }));
vi.mock('../../../apps/web/src/platform/config.ts', () => ({
  config: {
    basePath: '/REPS/',
    buildSha: 'test',
    clientBuild: 0,
    production: false,
    backendUrl: 'https://backend.example.test',
    backendKey: 'sb_publishable_test',
  },
}));

// The jsdom setup file already loaded setup.ts with the real (empty) config: load a fresh module graph under the mock.
vi.resetModules();
const backend = await import('@reps/backend');
const device = await import('@reps/device');
const { setupPlatform } = await import('../../../apps/web/src/platform/setup.ts');
const { closeDeviceStore, DB_NAME, DB_VERSION, STORES } =
  await import('../../../apps/web/src/platform/device-store/index.ts');

const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;

beforeEach(() => {
  vi.clearAllMocks();
  backend.resetBackendForTests();
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});
afterEach(async () => {
  await closeDeviceStore();
  window.history.replaceState(null, '', '/');
});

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

describe('Task 704 setupPlatform', () => {
  test('sign-in link tokens in the address are removed from it and the door adopts the session', async () => {
    // This device asked a code for the link's email, so it signs in without a question (ADR-050).
    window.localStorage.setItem('reps-auth-requested-email', 'a@example.test');
    window.history.replaceState(null, '', '/REPS/?next=%2Fcont#access_token=AT&refresh_token=RT&type=signup');
    setupPlatform();
    expect(backend.backendConfigured()).toBe(true);
    expect(window.location.hash).toBe('');
    expect(window.location.pathname).toBe('/REPS/');
    expect(window.location.search).toBe('?next=%2Fcont');
    expect(window.location.href).not.toContain('access_token');
    const restored = await backend.currentSession();
    expect(auth.setSession).toHaveBeenCalledWith({ access_token: 'AT', refresh_token: 'RT' });
    expect(restored).toEqual({ ok: true, value: expect.objectContaining({ accountId: 'acc-1' }) });
  });

  test('an address without tokens is left as it is and no session is adopted', async () => {
    window.history.replaceState(null, '', '/REPS/#/cont');
    setupPlatform();
    expect(window.location.hash).toBe('#/cont');
    await backend.currentSession();
    expect(auth.setSession).not.toHaveBeenCalled();
  });

  test('the device store it registers is the IndexedDB one: a draft written through @reps/device is in the database', async () => {
    setupPlatform();
    const put = await device.draftStore.put({ accountId: A, sets: [{ load: '60', unit: 'kg', reps: 5 }] } as never);
    expect(put.ok).toBe(true);
    expect(await readRaw(STORES.drafts, A)).toMatchObject({
      accountId: A,
      sets: [{ load: '60', unit: 'kg', reps: 5 }],
    });
    const read = await device.draftStore.get(A);
    expect(read).toEqual({ ok: true, value: expect.objectContaining({ accountId: A }) });
  });
});
