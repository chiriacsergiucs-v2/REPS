// Installed-app updates (D-428, ADR-019 revision, WP-029). The service worker installs a new build in the background;
// the app then shows "A new version is ready — Reload". Nothing activates silently: the waiting worker takes over
// only when the person presses Reload (or when every tab of the old version is closed).
import { config } from '../../platform/config.ts';

type Listener = () => void;
let waiting: ServiceWorker | null = null;
// Set when the person pressed Reload: the next controllerchange reloads even in a tab that had no controller at
// registration (a first-install tab the worker claimed later, then kept open until a release).
let applied = false;
const listeners = new Set<Listener>();

function setWaiting(worker: ServiceWorker | null): void {
  waiting = worker;
  for (const listener of listeners) listener();
}

export const updateStore = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  hasUpdate: (): boolean => waiting !== null,
  /** Activates the waiting worker; the page reloads when it takes control. */
  apply(): void {
    if (waiting) applied = true;
    waiting?.postMessage({ type: 'SKIP_WAITING' });
  },
};

/** Registers the worker in production builds only; dev and tests never cache anything. */
export function registerServiceWorker(container: ServiceWorkerContainer | undefined = navigator.serviceWorker): void {
  if (!config.production || !container) return;
  const base = config.basePath;
  let reloading = false;
  const hadController = Boolean(container.controller);
  container.addEventListener('controllerchange', () => {
    // The first install claims the page (no reload needed); an update the person applied reloads once into the new
    // build, also in a tab that had no controller at registration (UpdatePrompt and UpdateRequired both call apply()).
    if ((!hadController && !applied) || reloading) return;
    reloading = true;
    window.location.reload();
  });

  const track = (worker: ServiceWorker) => {
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && container.controller) setWaiting(worker);
    });
  };

  container
    .register(`${base}sw.js`, { scope: base, updateViaCache: 'none' })
    .then((registration) => {
      if (registration.waiting && container.controller) setWaiting(registration.waiting);
      if (registration.installing) track(registration.installing);
      registration.addEventListener('updatefound', () => {
        if (registration.installing) track(registration.installing);
      });
      const check = () => {
        registration.update().catch(() => undefined);
      };
      check();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
    })
    .catch(() => undefined);
}
