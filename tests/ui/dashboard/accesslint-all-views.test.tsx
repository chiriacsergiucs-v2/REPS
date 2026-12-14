// G-126: every plan dashboard view and state that renders in jsdom has no WCAG 2.2 A or AA violation the AccessLint
// engine finds. The whole app (shell, navigation and the routed view) renders from the published dataset that
// docs/research/dashboard/build-data.mjs builds from this checkout, as the plan dashboard data test does; fetch serves
// those files, so no request leaves the test. Contrast and layout are not checked in jsdom (no in-browser axe here).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { App } from '../../../docs/research/dashboard/app/src/App.tsx';
import { copy } from '../../../docs/research/dashboard/app/src/copy.ts';
import { workspaceCopy } from '../../../docs/research/dashboard/app/src/workspaceCopy.ts';

let dataDir = '';
beforeAll(() => {
  dataDir = mkdtempSync(join(tmpdir(), 'ritm-a11y-data-'));
  execFileSync('node', ['docs/research/dashboard/build-data.mjs', dataDir], { encoding: 'utf8' });
}, 60_000);

/** Serves the published dataset; `failing` names files whose request fails, `pending` files that never answer. */
function serveDataset({ failing = [], pending = [] }: { failing?: string[]; pending?: string[] } = {}): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const file = String(input).split('/').at(-1) ?? '';
      if (pending.includes(file)) return new Promise(() => undefined);
      if (failing.includes(file)) return { ok: false, status: 503, json: async () => ({}) };
      const body = readFileSync(join(dataDir, file), 'utf8');
      return { ok: true, status: 200, json: async () => JSON.parse(body) as unknown };
    }),
  );
}

// jsdom has no modal dialog support; opening is enough for this scan.
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.setAttribute('open', '');
};
// jsdom has no matchMedia; the app follows the system theme through it.
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
})) as unknown as typeof window.matchMedia;

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '#/');
  window.localStorage.clear();
});

async function renderRoute(hash: string, ready: () => Promise<unknown>, data?: Parameters<typeof serveDataset>[0]) {
  window.history.replaceState(null, '', hash);
  serveDataset(data);
  render(<App />);
  await ready();
}

const heading = () => screen.findByRole('heading', { level: 1 }, { timeout: 5000 });
const noLoading = async () => {
  await heading();
  await waitFor(() => expect(document.querySelector('[aria-busy="true"]')).toBeNull(), { timeout: 5000 });
};
// The Workspace content (list, board or graph) is drawn once the source snapshot is decoded.
const workspaceContent = async () => {
  await heading();
  await waitFor(() => expect(document.querySelector('.workspace-layout')).not.toBeNull(), { timeout: 5000 });
};

// Every route of docs/research/dashboard/app/src/router.ts and App.tsx, each tab, and one id of every entity kind.
const routes: [string, string, () => Promise<unknown>][] = [
  ['home', '#/', heading],
  ['start', '#/start', heading],
  ['competitors, apps tab', '#/competitori', heading],
  ['competitors, features tab', '#/competitori?tab=features', heading],
  ['competitors, raw tab', '#/competitori?tab=raw', heading],
  ['competitors, raw tab with no matching row', '#/competitori?tab=raw&q=zzzz-no-such-row', heading],
  ['catalogue feature detail', '#/CAT-001', heading],
  ['raw feature detail', '#/RAW-SRL-001', heading],
  ['proposals', '#/propuneri', heading],
  ['proposals, selected scope filter', '#/propuneri?scope=selected', heading],
  ['proposals with no match', '#/propuneri?q=zzzz-no-such-proposal', heading],
  ['proposal entry detail', '#/PF-001', heading],
  ['proposed task detail', '#/PT-001', heading],
  ['roadmap, milestones tab', '#/drum', heading],
  ['roadmap, layers tab', '#/drum?tab=layers', heading],
  ['roadmap, tasks tab', '#/drum?tab=tasks', heading],
  ['milestone detail', '#/PM-01', heading],
  ['early decision detail', '#/ED-01', heading],
  ['decisions', '#/decizii', heading],
  ['decisions, sheet with no matching row', '#/decizii?sq=zzzz-no-such-entry', heading],
  ['decision detail', '#/decizii/1', heading],
  ['ADR candidate detail', '#/PA-001', heading],
  ['open question detail', '#/PO-001', heading],
  ['risk detail', '#/PRK-001', heading],
  ['trust', '#/incredere', heading],
  ['research line', '#/linie/1', noLoading],
  ['research chapter', '#/capitol/1', noLoading],
  ['workspace list', '#/workspace', workspaceContent],
  ['workspace readiness board', '#/workspace?layout=board', workspaceContent],
  ['workspace dependency graph', '#/workspace?layout=graph', workspaceContent],
  [
    'workspace list with the detail drawer open',
    '#/workspace?item=proposal%3APF-001',
    async () => {
      await workspaceContent();
      return screen.findByRole('dialog', { hidden: true }, { timeout: 5000 });
    },
  ],
  ['verified progress', '#/workspace/progress', noLoading],
  ['delivery evidence item', '#/workspace/delivery/DP-03', noLoading],
  ['unknown route', '#/nope', () => screen.findByText(copy('ro', 'notFound'), {}, { timeout: 5000 })],
];

describe('G-126 AccessLint scan of every dashboard view (published dataset, jsdom)', () => {
  test.each(routes)(
    '%s (%s)',
    async (_name, hash, ready) => {
      await renderRoute(hash, ready);
      expect(document.body).toBeAccessible();
    },
    30_000,
  );
});

describe('G-126 AccessLint scan of the loading and failure states', () => {
  test('the whole app while the plan is loading', async () => {
    await renderRoute('#/', () => screen.findByText(copy('ro', 'loading')), { pending: ['plan.json'] });
    expect(document.body).toBeAccessible();
  });

  test('the whole app when the plan cannot load', async () => {
    await renderRoute('#/', () => screen.findByText(copy('ro', 'loadError'), { exact: false }), {
      failing: ['plan.json'],
    });
    expect(document.body).toBeAccessible();
  });

  test('the Workspace while its source snapshot is loading', async () => {
    await renderRoute('#/workspace', () => screen.findByText(workspaceCopy.ro.loading, {}, { timeout: 5000 }), {
      pending: ['workspace.json'],
    });
    expect(document.body).toBeAccessible();
  });

  test('the Workspace when its source snapshot cannot load', async () => {
    await renderRoute('#/workspace', () => screen.findByRole('alert', {}, { timeout: 5000 }), {
      failing: ['workspace.json'],
    });
    expect(document.body).toBeAccessible();
  });

  test('the English shell and Workspace', async () => {
    window.localStorage.setItem('ritm-plan-lang', 'en');
    await renderRoute('#/workspace', workspaceContent);
    expect(screen.getByRole('button', { name: /Schimbă în română/ })).toBeTruthy();
    expect(document.body).toBeAccessible();
  });
});
