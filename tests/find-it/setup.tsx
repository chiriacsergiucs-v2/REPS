// Find-it harness (docs/flow-05/ui-tests.md §2; ADR-017): renders the bare app (real router and shell) at a phone or
// desktop width, in a light or dark system theme, with a fixed clock and an optional signed-in account. The harness
// itself holds no domain screen: a test imports the modules of the domains it covers (`./modules/*.ts`), which add
// their screens, `data/` fakes and session hooks, so a change in one domain selects no test of another (Task 1062).
// `./modules/all.ts` is the whole app, for tests that cross domains. A screen, section or `data/` method the test
// reaches without its module fails the test, so nothing is left out unnoticed. Queries are by role, label and
// visible text only (ESLint refuses selectors in tests/find-it). Every find-it test ends with the automated
// accessibility check of the rendered screen (layer A, ui-tests.md §3 rule 5 and §4 A-01; T-191 in jsdom).
import { clearPendingStore } from '@reps/backend';
import { cleanup, render, screen, type RenderResult } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, beforeAll, expect } from 'vitest';
import { App } from '../../apps/web/src/app/App.tsx';
import type { AppParts } from '../../apps/web/src/app/parts.tsx';
import { href } from '../../apps/web/src/app/router.tsx';
import type { Account, AppData } from '../../apps/web/src/app/services.tsx';
import type { AccountId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { fakeIdentity } from './fakes/identity.ts';
import { buildData, buildHooks, buildParts, missing } from './registry.tsx';
import { AXE_EXTRA_RULES, AXE_TAGS, describeViolations } from './axe-rules.ts';

export type Width = 390 | 1280;
/** One run at the phone width: jsdom draws no layout, so a second width repeats the same DOM (D-737). */
export const WIDTHS: readonly Width[] = [390];
/** Only for a screen whose code branches on the width (SCR-053, `PreviewScreen` BP_SM). */
export const BOTH_WIDTHS: readonly Width[] = [390, 1280];

export const CLIENT: Account = { id: '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId, email: 'ana@example.test' };

export interface RenderAppOptions {
  route?: string;
  width?: Width;
  /** The signed-in account; `'restore'` lets the app restore the session from `data.identity` as production does. */
  account?: Account | null | 'restore';
  /** In-memory `data/` fakes (ui-tests.md §2 rule 1); missing ones get a default fake. */
  data?: Partial<AppData>;
  /** ISO instant; ADR-013 tests use 2026-12-07 and 2026-12-08 (TV vectors). */
  now?: string;
  /** A moving clock for tests that watch time pass; when given it replaces the fixed `now`. */
  clock?: () => string;
  theme?: 'light' | 'dark';
}

function mediaMatches(query: string, width: number, theme: 'light' | 'dark'): boolean {
  return query.split(',').some((part) => {
    const conditions = [...part.matchAll(/\(([^)]+)\)/g)].map((m) => (m[1] ?? '').trim());
    return conditions.every((condition) => {
      const [feature = '', rawValue = ''] = condition.split(':').map((s) => s.trim());
      const px = Number.parseFloat(rawValue);
      if (feature === 'min-width') return width >= px;
      if (feature === 'max-width') return width <= px;
      if (feature === 'prefers-color-scheme') return rawValue === theme;
      if (feature === 'pointer') return rawValue === (width < 1024 ? 'coarse' : 'fine');
      return false;
    });
  });
}

type Screen = NonNullable<AppParts['AdminRoute']>;

/** A rendered app whose accessibility check has not run yet (reset by `renderApp`). */
let unchecked = false;

/**
 * Layer A (A-01): axe-core over everything rendered in the body, with the WCAG A and AA rules. `color-contrast` is off
 * here because axe-core states it does not work in jsdom (its README › JSDOM); contrast is checked from the tokens
 * (T-01, tests/design/contrast.test.ts) and in the browser scan (T-191, e2e/a11y.spec.ts).
 */
export async function axeViolations(): Promise<string[]> {
  const result = await axe.run(document.body, {
    runOnly: { type: 'tag', values: [...AXE_TAGS] },
    rules: {
      'color-contrast': { enabled: false },
      ...Object.fromEntries(AXE_EXTRA_RULES.map((id) => [id, { enabled: true }])),
    },
    resultTypes: ['violations'],
  });
  return describeViolations(result.violations);
}

/**
 * Runs the check once per test on the last rendered screen. Called after every test (below) and by the reset helpers
 * that unmount in their own `afterEach` (strength, coaching, transfer) before they unmount.
 */
export async function expectAccessible(): Promise<void> {
  if (!unchecked) return;
  unchecked = false;
  expect(await axeViolations()).toEqual([]);
}

// The route chunks load on demand in the app (G-092); here those of the registered modules are loaded once per file
// before the first test, so a screen renders in the same pass as in the tests written before the split.
// tests/ui/app/shell.test.tsx covers a route whose chunk is still loading.
beforeAll(() => Promise.all(Object.values(buildParts()).map((part) => (part as Screen | undefined)?.preload?.())));

// Registered when a test file imports this harness, so it runs before the setup file's unmount (hooks run in stack
// order); a file whose own afterEach unmounts calls `expectAccessible` first. A failed check still unmounts, so it
// never leaks into the next test.
afterEach(async () => {
  try {
    await expectAccessible();
  } finally {
    cleanup();
  }
  // A test that reached a domain its modules do not give renders less than the app does: add the module.
  const reached = [...missing];
  missing.clear();
  expect(reached, 'reached without its module (tests/find-it/modules)').toEqual([]);
});

export function renderApp(options: RenderAppOptions = {}): RenderResult & { user: UserEvent } {
  unchecked = true;
  clearPendingStore(); // the per-tab store is module state: every render is a new tab
  const {
    route = '/',
    width = 390,
    account = null,
    now = '2026-12-08T10:00:00.000Z',
    theme = 'light',
    clock,
  } = options;
  const data = buildData({
    ...options.data,
    identity: options.data?.identity ?? fakeIdentity(),
    resendPending: options.data?.resendPending ?? (async () => undefined),
  });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  window.matchMedia = (query: string) =>
    ({
      matches: mediaMatches(query, width, theme),
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }) as MediaQueryList;
  // A fresh tab on a fresh device: nothing kept from an earlier test (SCR-001 keeps the typed address per tab).
  window.sessionStorage.clear();
  window.localStorage.clear();
  window.history.replaceState(null, '', href(route));
  const user = userEvent.setup();
  const services = {
    now: () => (clock ? clock() : now) as Instant,
    data,
    hooks: buildHooks(),
    ...(account === 'restore' ? {} : { account }),
  };
  const result = render(<App parts={buildParts()} services={services} />);
  return { ...result, user };
}

/** A-02: exactly one h1 and no skipped heading levels. */
export function expectHeadingOutline(): void {
  const levels = screen.getAllByRole('heading').map((h) => Number(h.tagName.slice(1)));
  expect(levels.filter((level) => level === 1)).toHaveLength(1);
  levels.reduce((previous, level) => {
    expect(level - previous).toBeLessThanOrEqual(1);
    return level;
  }, 0);
}
