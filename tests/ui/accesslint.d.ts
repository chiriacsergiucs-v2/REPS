// Type of the `toBeAccessible()` matcher that tests/ui/setup.ts registers (@accesslint/vitest, G-126). The package's
// own augmentation does not reach Vitest 5's `Matchers` interface, so it is declared here.
import type { AccessibleMatcherOptions } from '@accesslint/vitest';

declare module 'vitest' {
  // The type parameters must repeat Vitest's declaration exactly for the interfaces to merge; T is not used here.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface Matchers<R extends void | Promise<void> = void | Promise<void>, T = unknown> {
    toBeAccessible(options?: AccessibleMatcherOptions): R;
  }
}
