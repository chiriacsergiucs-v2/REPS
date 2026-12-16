// The web app's platform set-up (ADR-032, Task 704): builds the browser implementations the platform-neutral packages
// ask for and hands them over once. `main.tsx` calls `setupPlatform()` as its first statement, before anything touches
// the backend. The packages themselves hold no browser code (EN-4, EN-5; tests/architecture):
//  - `@ritm/backend`: the build settings (config.ts, from import.meta.env), the session store (localStorage) and the
//    environment (window, history, navigator); the sign-in link in the address is taken here (`captureLaunchLink`);
//  - `@ritm/device`: the IndexedDB device store (platform/device-store).
// Not configured (no backend URL or key in the build): the app stays signed out and sends nothing (WP-025).
import { configureBackend, type Environment, type SessionStore } from '@ritm/backend';
import { config } from './config.ts';
import { registerWebDeviceStore } from './device-store/index.ts';

/** The session lives in the device's localStorage, one known place (relaunch, sign-out; ADR-007). */
export const webSessionStore: SessionStore = {
  get: (key) => globalThis.localStorage?.getItem(key) ?? null,
  set: (key, value) => globalThis.localStorage?.setItem(key, value),
  remove: (key) => globalThis.localStorage?.removeItem(key),
};

/** The page: its address, its history and the connection state the browser reports (D-317). */
export const webEnvironment: Environment = {
  isOnline: () => typeof navigator === 'undefined' || navigator.onLine !== false,
  launchLocation: () => (typeof window === 'undefined' ? null : window.location),
  replaceLaunchPath: (pathAndQuery) => window.history.replaceState(window.history.state, '', pathAndQuery),
  redirectUrl: (basePath) => (typeof window === 'undefined' ? null : new URL(basePath, window.location.origin).href),
};

/** Registers the web implementations; call once, first. A later call replaces them (tests). */
export function setupPlatform(): void {
  registerWebDeviceStore();
  configureBackend({
    settings: {
      url: config.backendUrl,
      publishableKey: config.backendKey,
      basePath: config.basePath,
      production: config.production,
      clientBuild: config.clientBuild,
    },
    sessionStore: webSessionStore,
    environment: webEnvironment,
  });
}
