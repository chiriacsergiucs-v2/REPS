// The service worker template (WP-029, D-428): what install, activate, message and fetch do. The source runs in a fake
// worker scope with the build placeholders filled in; no production build is needed (tests/build/sw-scope covers that).
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const source = readFileSync(new URL('../../apps/web/src/app/pwa/sw.js', import.meta.url), 'utf8')
  .replace("'__REPS_VERSION__'", "'v2'")
  .replace("'__REPS_SCOPE__'", "'/REPS/'")
  .replace("'__REPS_SHELL__'", "'/REPS/index.html'")
  .replace('__REPS_PRECACHE__', "['/REPS/index.html', '/REPS/assets/app.js']");

const ORIGIN = 'https://example.test';

function worker(cached: Record<string, string> = {}, names: string[] = []) {
  const listeners: Record<string, (event: unknown) => void> = {};
  const addAll = vi.fn<(requests: { url: string; cache: string }[]) => Promise<void>>(async () => undefined);
  const open = vi.fn<
    (name: string) => Promise<{ addAll: typeof addAll; match: (path: string) => Promise<string | undefined> }>
  >(async () => ({ addAll, match: async (path: string) => cached[path] }));
  const remove = vi.fn<(name: string) => Promise<boolean>>(async () => true);
  const skipWaiting = vi.fn();
  const claim = vi.fn(async () => undefined);
  const self = {
    location: { origin: ORIGIN },
    clients: { claim },
    skipWaiting,
    addEventListener: (type: string, listener: (event: unknown) => void) => (listeners[type] = listener),
  };
  class Request {
    url: string;
    cache: string;
    constructor(url: string, init: { cache: string }) {
      this.url = url;
      this.cache = init.cache;
    }
  }
  const caches = { open, keys: async () => names, delete: remove };
  runInNewContext(source, { self, caches, Request, Response: { error: () => 'network-error' }, URL, Promise, Set });

  const extendable = (type: string) => {
    let waited: Promise<unknown> = Promise.resolve();
    listeners[type]?.({ waitUntil: (p: Promise<unknown>) => (waited = p) });
    return waited;
  };
  const fetchEvent = (url: string, init: { method?: string; mode?: string } = {}) => {
    let response: Promise<unknown> | undefined;
    listeners.fetch?.({
      request: { method: init.method ?? 'GET', mode: init.mode ?? 'no-cors', url },
      respondWith: (r: Promise<unknown>) => (response = r),
    });
    return response;
  };
  return { listeners, extendable, fetchEvent, open, addAll, remove, skipWaiting, claim };
}

describe('service worker lifecycle', () => {
  let w: ReturnType<typeof worker>;
  beforeEach(() => {
    w = worker({}, ['reps-shell-v1', 'reps-shell-v2', 'other-cache']);
  });

  test('install precaches the shell past the HTTP cache, hashed assets from it, and does not skip waiting', async () => {
    await w.extendable('install');
    expect(w.open).toHaveBeenCalledWith('reps-shell-v2');
    expect(w.addAll.mock.calls[0]?.[0].map((r) => [r.url, r.cache])).toEqual([
      ['/REPS/index.html', 'reload'],
      ['/REPS/assets/app.js', 'default'],
    ]);
    expect(w.skipWaiting).not.toHaveBeenCalled();
  });

  test('activate deletes only the older shell caches and then claims the pages', async () => {
    await w.extendable('activate');
    expect(w.remove.mock.calls.map(([name]) => name)).toEqual(['reps-shell-v1']);
    expect(w.claim).toHaveBeenCalledOnce();
  });

  test('only the SKIP_WAITING message skips waiting', () => {
    for (const data of [undefined, null, { type: 'OTHER' }]) w.listeners.message?.({ data });
    expect(w.skipWaiting).not.toHaveBeenCalled();
    w.listeners.message?.({ data: { type: 'SKIP_WAITING' } });
    expect(w.skipWaiting).toHaveBeenCalledOnce();
  });
});

describe('service worker fetch', () => {
  const cached = { '/REPS/index.html': 'shell', '/REPS/assets/app.js': 'app' };

  test('a shell file is answered from the cache, and a navigation with the shell', async () => {
    const w = worker(cached);
    await expect(w.fetchEvent(`${ORIGIN}/REPS/assets/app.js`)).resolves.toBe('app');
    await expect(w.fetchEvent(`${ORIGIN}/REPS/jurnal`, { mode: 'navigate' })).resolves.toBe('shell');
  });

  test('a shell file missing from the cache answers a network error', async () => {
    await expect(worker({}).fetchEvent(`${ORIGIN}/REPS/assets/app.js`)).resolves.toBe('network-error');
  });

  test('backend requests, writes and unknown files are never intercepted', () => {
    const w = worker(cached);
    expect(w.fetchEvent('https://backend.test/rest/v1/food_entries')).toBeUndefined();
    expect(w.fetchEvent(`${ORIGIN}/REPS/assets/app.js`, { method: 'POST' })).toBeUndefined();
    expect(w.fetchEvent(`${ORIGIN}/REPS/assets/other.js`)).toBeUndefined();
    expect(w.fetchEvent(`${ORIGIN}/elsewhere`, { mode: 'navigate' })).toBeUndefined();
    expect(w.open).not.toHaveBeenCalled();
  });
});
