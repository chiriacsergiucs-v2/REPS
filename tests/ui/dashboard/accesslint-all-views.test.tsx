// G-126: every plan dashboard view and state that renders in jsdom has no WCAG 2.2 A or AA violation the AccessLint
// engine finds. The whole app (shell, navigation and the routed view) renders from the published dataset that
// docs/research/dashboard/build-data.mjs builds from this checkout; fetch serves those files, so no request leaves the
// test. Contrast and layout are not checked in jsdom (no in-browser axe here).
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { App } from '../../../docs/research/dashboard/app/src/App.tsx';
import { copy } from '../../../docs/research/dashboard/app/src/copy.ts';
import { buildDataset, serveDataset, stubMatchMedia } from './dataset.ts';

let dataDir = '';
beforeAll(() => {
  dataDir = buildDataset();
  stubMatchMedia();
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '#/');
  window.localStorage.clear();
});

async function renderRoute(hash: string, ready: () => Promise<unknown>, data?: Parameters<typeof serveDataset>[1]) {
  window.history.replaceState(null, '', hash);
  serveDataset(dataDir, data);
  render(<App />);
  await ready();
}

const heading = () => screen.findByRole('heading', { level: 1 }, { timeout: 5000 });
const noLoading = async () => {
  await heading();
  await waitFor(() => expect(document.querySelector('[aria-busy="true"]')).toBeNull(), { timeout: 5000 });
};

// Every route of docs/research/dashboard/app/src/App.tsx, each tab, and one record of every kind.
const routes: [string, string, () => Promise<unknown>][] = [
  ['milestones (home)', '#/', heading],
  ['milestone detail', '#/etapa/mvp', heading],
  ['epic', '#/epic/1', heading],
  ['task', '#/sarcina/44', heading],
  ['task with legal warnings', '#/sarcina/66', heading],
  ['questions', '#/intrebari', heading],
  ['questions filtered by milestone and kind', '#/intrebari?etapa=v1&tip=decision', heading],
  ['questions with no match', '#/intrebari?etapa=pilot&tip=risk&stare=answered', heading],
  ['question detail', '#/intrebare/12', heading],
  ['legal', '#/legal', heading],
  ['legal item', '#/legal/1', heading],
  ['export', '#/export', heading],
  ['feature map', '#/harta', heading],
  ['feature map as columns', '#/harta?vedere=lista', heading],
  ['feature map with a selected feature', '#/harta?etapa=mvp&f=193&gata=1', heading],
  ['old id opens its record', '#/WP-044', heading],
  ['competitors, apps tab', '#/competitori', heading],
  ['competitors, features tab', '#/competitori?tab=features', heading],
  ['competitors, raw tab', '#/competitori?tab=raw', heading],
  ['competitors, raw tab with no matching row', '#/competitori?tab=raw&q=zzzz-no-such-row', heading],
  ['catalogue feature detail', '#/CAT-001', heading],
  ['raw feature detail', '#/RAW-SRL-001', heading],
  ['research line', '#/linie/1', noLoading],
  ['research chapter', '#/capitol/1', noLoading],
  ['unknown route', '#/nope', () => screen.findByText(copy('ro', 'notFound'), { exact: false }, { timeout: 5000 })],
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
    await renderRoute('#/', () => screen.findByText(copy('ro', 'loading')), { pending: ['planning.json'] });
    expect(document.body).toBeAccessible();
  });

  test('the whole app when the planning data cannot load', async () => {
    await renderRoute('#/', () => screen.findByText(copy('ro', 'loadError'), { exact: false }), {
      failing: ['planning.json'],
    });
    expect(document.body).toBeAccessible();
  });

  test('the English shell and Task page', async () => {
    window.localStorage.setItem('reps-plan-lang', 'en');
    await renderRoute('#/sarcina/44', heading);
    expect(screen.getByRole('button', { name: /Schimbă în română/ })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/^Task 44 · /);
    expect(document.body).toBeAccessible();
  });
});
