// jsdom project setup: React act() environment and Testing Library cleanup between tests.
import { cleanup } from '@testing-library/react';
import '@accesslint/vitest'; // registers toBeAccessible() (WCAG 2.2 A and AA, G-126)
import { afterEach } from 'vitest';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
afterEach(() => {
  cleanup();
});
