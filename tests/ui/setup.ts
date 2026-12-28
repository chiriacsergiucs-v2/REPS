// jsdom project setup: React act() environment and Testing Library cleanup between tests.
import { cleanup, configure } from '@testing-library/react';
import '@accesslint/vitest'; // registers toBeAccessible() (WCAG 2.2 A and AA, G-126)
import { afterEach } from 'vitest';
import { setupPlatform } from '../../apps/web/src/platform/setup.ts';

// Task 704: the browser implementations of the platform packages, as main.tsx registers them (no backend in tests).
setupPlatform();
// A lazy screen chunk can take more than the 1 s default on a loaded CI runner (S2 failed so on PR 555).
configure({ asyncUtilTimeout: 3000 });
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
afterEach(() => {
  cleanup();
});
