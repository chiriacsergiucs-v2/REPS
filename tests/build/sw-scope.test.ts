// The shipped service worker (WP-029) answers navigations in its scope with the app shell, except under `dashboard/` and
// `dashboard-technical/`, where the Pages workflow publishes the presentation page and the FLOW 08 dashboard
// (.github/workflows/pages.yml): a visitor who has opened the app must still reach them. The built `sw.js` runs in a fake worker scope and its fetch handler is called.
import { runInNewContext } from 'node:vm';
import { beforeAll, describe, expect, test } from 'vitest';
import { buildApp, type Built } from './build.ts';

type FetchEvent = { request: { method: string; url: string; mode: string }; respondWith: (r: unknown) => void };

let onFetch: (event: FetchEvent) => void;

beforeAll(async () => {
  const built: Built = await buildApp();
  const source = built.files['sw.js'];
  expect(source, 'dist/sw.js').toBeTruthy();
  const listeners: Record<string, (event: never) => void> = {};
  const self = {
    location: { origin: 'https://example.test' },
    addEventListener: (type: string, listener: (event: never) => void) => (listeners[type] = listener),
  };
  const caches = { open: () => Promise.resolve({ match: () => Promise.resolve(undefined) }) };
  runInNewContext(source ?? '', { self, caches, Response: { error: () => null }, URL });
  onFetch = listeners.fetch as unknown as (event: FetchEvent) => void;
}, 120_000);

function answered(path: string, mode = 'navigate'): boolean {
  let handled = false;
  onFetch({
    request: { method: 'GET', url: `https://example.test${path}`, mode },
    respondWith: () => {
      handled = true;
    },
  });
  return handled;
}

describe('service worker scope', () => {
  test('an app navigation is answered from the shell', () => {
    expect(answered('/RitM/jurnal')).toBe(true);
  });

  test('a dashboard navigation and its files go to the network', () => {
    expect(answered('/RitM/dashboard/')).toBe(false);
    expect(answered('/RitM/dashboard-technical/')).toBe(false);
    // The feature-plan dashboard is published under the technical prefix (docs/research/dashboard/README.md).
    expect(answered('/RitM/dashboard-technical/plan/')).toBe(false);
    expect(answered('/RitM/dashboard-technical/plan/data/plan.json', 'no-cors')).toBe(false);
    expect(answered('/RitM/dashboard-technical/screens/01-sign-in-390.png', 'no-cors')).toBe(false);
  });
});
