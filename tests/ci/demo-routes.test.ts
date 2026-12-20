// Task 699: the dev-only /user and /trainer demo routes (path match, local-backend guard, role to landing).
import type { IncomingMessage, ServerResponse } from 'node:http';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { demoRoutes, isLocalBackend, roleOfPath } from '../../scripts/demo/demo-routes.ts';

describe('roleOfPath', () => {
  test('matches /REPS/user, /REPS/trainer and a trailing slash', () => {
    expect(roleOfPath('/REPS/user', '/REPS/')).toBe('user');
    expect(roleOfPath('/REPS/trainer', '/REPS/')).toBe('trainer');
    expect(roleOfPath('/REPS/user/', '/REPS/')).toBe('user');
    expect(roleOfPath('/REPS/trainer//', '/REPS/')).toBe('trainer');
  });

  test('matches nothing else', () => {
    for (const path of [
      '/REPS/',
      '/REPS',
      '/REPS/users',
      '/REPS/user/x',
      '/REPS/jurnal',
      '/user',
      '/other/user',
      '',
      '/REPS/User',
    ]) {
      expect(roleOfPath(path, '/REPS/')).toBeNull();
    }
  });
});

describe('isLocalBackend', () => {
  test('is true only for 127.0.0.1, localhost and [::1]', () => {
    for (const url of ['http://127.0.0.1:54321', 'http://localhost:54321', 'http://[::1]:54321', 'http://localhost']) {
      expect(isLocalBackend(url)).toBe(true);
    }
  });

  test('is false for a hosted URL, a lookalike, an empty or an invalid value', () => {
    for (const url of [
      'https://project.supabase.co',
      'https://localhost.example.test',
      'https://127.0.0.1.example.test',
      'http://0.0.0.0:54321',
      'localhost',
      '',
      undefined,
      'not a url',
    ]) {
      expect(isLocalBackend(url)).toBe(false);
    }
  });
});

type Middleware = (req: IncomingMessage, res: ServerResponse, next: () => void) => void;

function mount(env: Record<string, string | undefined>, base = '/REPS/') {
  let middleware: Middleware | undefined;
  const plugin = demoRoutes();
  const configure = plugin.configureServer as (server: unknown) => void;
  configure({
    config: { base, env },
    middlewares: { use: (fn: Middleware) => void (middleware = fn) },
  });
  return middleware as Middleware;
}

function exchange(middleware: Middleware, url: string, method = 'GET') {
  const headers = new Map<string, string>();
  let ended!: () => void;
  const done = new Promise<void>((resolve) => void (ended = resolve));
  const res = {
    statusCode: 200,
    body: '',
    setHeader: (name: string, value: string) => void headers.set(name.toLowerCase(), value),
    end(text?: string) {
      this.body = text ?? '';
      ended();
    },
  };
  const next = vi.fn(() => ended());
  middleware({ url, method } as IncomingMessage, res as unknown as ServerResponse, next);
  return { res, headers, next, done };
}

afterEach(() => vi.unstubAllGlobals());

describe('demoRoutes', () => {
  test('is a serve-only plugin', () => {
    expect(demoRoutes().apply).toBe('serve');
  });

  test('other paths and methods go on to the next middleware', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const middleware = mount({ VITE_BACKEND_URL: 'http://127.0.0.1:54321', VITE_BACKEND_PUBLISHABLE_KEY: 'k' });
    for (const [url, method] of [
      ['/REPS/jurnal', 'GET'],
      ['/REPS/user', 'POST'],
    ] as const) {
      const out = exchange(middleware, url, method);
      await out.done;
      expect(out.next).toHaveBeenCalledOnce();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('a hosted URL answers 503 and never sends the demo password', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    for (const env of [
      { VITE_BACKEND_URL: 'https://project.supabase.co', VITE_BACKEND_PUBLISHABLE_KEY: 'k' },
      { VITE_BACKEND_URL: undefined, VITE_BACKEND_PUBLISHABLE_KEY: 'k' },
      { VITE_BACKEND_URL: 'http://127.0.0.1:54321', VITE_BACKEND_PUBLISHABLE_KEY: undefined },
    ]) {
      const out = exchange(mount(env), '/REPS/user');
      await out.done;
      expect(out.res.statusCode).toBe(503);
      expect(out.res.body).toContain('Demo indisponibil');
      expect(out.next).not.toHaveBeenCalled();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each([
    ['user', 'atlet@demo.reps.test', 'jurnal'],
    ['trainer', 'antrenor@demo.reps.test', 'conexiuni'],
  ])(
    'a local backend signs the %s in and redirects to the landing screen with the session in the fragment',
    async (role, email, landing) => {
      const fetchMock = vi.fn(async () => Response.json({ access_token: 'AT', refresh_token: 'RT' }));
      vi.stubGlobal('fetch', fetchMock);
      const out = exchange(
        mount({ VITE_BACKEND_URL: 'http://127.0.0.1:54321', VITE_BACKEND_PUBLISHABLE_KEY: 'k' }),
        `/REPS/${role}?x=1`,
      );
      await out.done;
      expect(out.res.statusCode).toBe(302);
      expect(out.headers.get('location')).toBe(`/REPS/${landing}#access_token=AT&refresh_token=RT`);
      expect(out.headers.get('cache-control')).toBe('no-store');
      const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe('http://127.0.0.1:54321/auth/v1/token?grant_type=password');
      expect(JSON.parse(init.body as string).email).toBe(email);
    },
  );

  test('a refused or failed sign-in answers 503, with no redirect', async () => {
    const env = { VITE_BACKEND_URL: 'http://localhost:54321', VITE_BACKEND_PUBLISHABLE_KEY: 'k' };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('no', { status: 400 })),
    );
    const refused = exchange(mount(env), '/REPS/user');
    await refused.done;
    expect(refused.res.statusCode).toBe(503);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ access_token: 'AT' })),
    );
    const partial = exchange(mount(env), '/REPS/user');
    await partial.done;
    expect(partial.res.statusCode).toBe(503);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new Error('down'))),
    );
    const failed = exchange(mount(env), '/REPS/trainer/');
    await failed.done;
    expect(failed.res.statusCode).toBe(503);
    expect(failed.headers.has('location')).toBe(false);
  });

  test('a base without a trailing slash is read as one', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ access_token: 'AT', refresh_token: 'RT' })),
    );
    const out = exchange(
      mount({ VITE_BACKEND_URL: 'http://[::1]:54321', VITE_BACKEND_PUBLISHABLE_KEY: 'k' }, '/REPS'),
      '/REPS/user',
    );
    await out.done;
    expect(out.headers.get('location')).toBe('/REPS/jurnal#access_token=AT&refresh_token=RT');
  });
});
