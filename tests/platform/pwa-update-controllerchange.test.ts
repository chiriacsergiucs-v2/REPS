// Task 797 (D-729 catch-up): a tab that had no controller at registration (first install) reloads on controllerchange
// once the person has applied a waiting update, and not before.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const reload = vi.fn();
beforeEach(() => {
  vi.resetModules();
  reload.mockReset();
  vi.doMock('../../apps/web/src/platform/config.ts', () => ({ config: { basePath: '/', production: true } }));
  vi.stubGlobal('window', { location: { reload } });
  vi.stubGlobal('document', { addEventListener: () => undefined, visibilityState: 'hidden' });
});
afterEach(() => {
  vi.doUnmock('../../apps/web/src/platform/config.ts');
  vi.unstubAllGlobals();
});

async function setup({ waiting }: { waiting: boolean }) {
  const { registerServiceWorker, updateStore } = await import('../../apps/web/src/app/pwa/update.ts');
  const postMessage = vi.fn();
  const worker = { state: 'installed', postMessage, addEventListener: () => undefined };
  let change = () => {};
  let found = () => {};
  const registration = {
    waiting: null,
    installing: null as unknown,
    addEventListener: (_type: string, fn: () => void) => (found = fn),
    update: () => Promise.resolve(),
  };
  // The first install: no controller when the page registers; the worker claims the page later.
  const container = {
    controller: null as object | null,
    addEventListener: (_type: string, fn: () => void) => (change = fn),
    register: () => Promise.resolve(registration),
  };
  registerServiceWorker(container as unknown as ServiceWorkerContainer);
  await Promise.resolve();
  const claimPage = () => {
    container.controller = {};
    change();
  };
  const release = () => {
    let installed = () => {};
    registration.installing = { ...worker, addEventListener: (_t: string, fn: () => void) => (installed = fn) };
    found();
    installed();
  };
  if (waiting) {
    claimPage();
    release();
  }
  return { updateStore, claimPage, postMessage };
}

describe('Task 797 first-install tab reload', () => {
  test('the first claim of the page does not reload', async () => {
    const { claimPage } = await setup({ waiting: false });
    claimPage();
    expect(reload).not.toHaveBeenCalled();
  });

  test('apply() with nothing waiting does not arm the reload', async () => {
    const { updateStore, claimPage } = await setup({ waiting: false });
    updateStore.apply();
    claimPage();
    expect(reload).not.toHaveBeenCalled();
  });

  test('after apply() the next controllerchange reloads, once', async () => {
    const { updateStore, claimPage, postMessage } = await setup({ waiting: true });
    expect(reload).not.toHaveBeenCalled();
    expect(updateStore.hasUpdate()).toBe(true);
    updateStore.apply();
    expect(postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    claimPage();
    claimPage();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
