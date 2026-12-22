// The feature map and tree views of the plan dashboard (docs/research/dashboard/app/src/views/{Map,Tree}.tsx; Task 902):
// columns, picking and the request text, the selected feature with its lines and marks, zoom and drag. The app renders
// with a small synthetic planning.json in place of the published one, so no expectation depends on the planning store.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { App } from '../../../docs/research/dashboard/app/src/App.tsx';
import { copy, type CopyKey } from '../../../docs/research/dashboard/app/src/copy.ts';
import { buildDataset, serveDataset, stubMatchMedia } from './dataset.ts';

const t = (key: CopyKey, params?: Record<string, string | number>) => copy('en', key, params);

const epic = (number: number, title: string, feature: string | null = null) => ({
  number,
  title,
  summary: '',
  feature,
  questions: [],
  history: [],
  was: [],
  sourceFiles: [],
});
const task = (number: number, of: number, status = 'todo', after: number[] = [], asks: number[] = []) => ({
  number,
  title: `Work ${number}`,
  epic: of,
  alsoEpics: [],
  milestone: 'mvp',
  status,
  needs: { questions: asks, tasks: after, legal: [], acceptance: [], tests: [] },
  evidence: '',
  history: [],
  was: [],
  excerpt: '',
  sourceFiles: [],
});

const planning = {
  meta: { generatedAt: '2026-12-22T00:00:00.000Z', head: 'test' },
  milestones: [{ id: 'mvp', name: 'MVP', order: 1, description: '', was: [], sourceFiles: [] }],
  epics: [epic(1, 'Alpha', 'F-001'), epic(2, 'Beta'), epic(3, 'Gamma'), epic(4, 'Delta'), epic(5, 'Zeta')],
  tasks: [task(10, 1), task(20, 2, 'todo', [10]), task(30, 3, 'todo', [20], [1]), task(40, 4, 'done'), task(50, 5)],
  questions: [
    {
      number: 1,
      title: 'Which',
      kind: 'decision',
      status: 'open',
      answer: '',
      was: [],
      excerpt: '',
      sourceFiles: [],
    },
  ],
  legal: [],
  legalFindings: null,
  map: {
    ready: [10, 50],
    next: [20],
    screens: [{ id: 'SCR-001', name: 'Sign in', features: ['F-001'], design: 'drawn', code: 'built' }],
  },
};

let dataDir = '';
beforeAll(() => {
  dataDir = buildDataset();
  writeFileSync(join(dataDir, 'planning.json'), JSON.stringify(planning));
  stubMatchMedia();
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'clipboard');
  window.history.replaceState(null, '', '#/');
  window.localStorage.clear();
});

async function open(hash: string): Promise<void> {
  window.localStorage.setItem('reps-plan-lang', 'en');
  window.history.replaceState(null, '', hash);
  serveDataset(dataDir);
  render(<App />);
  await screen.findByRole('heading', { level: 1, name: t('mapTitle') }, { timeout: 5000 });
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const pickFeature = (name: string) => screen.getByRole('checkbox', { name: t('mapPickFeature', { name }) });
const column = (key: CopyKey) => within(screen.getByRole('region', { name: t(key) }));
const titles = (key: CopyKey) =>
  column(key)
    .queryAllByRole('listitem')
    .map((li) => li.getAttribute('data-epic'));
const request = (n: number) => screen.getByRole('textbox', { name: t('mapRequest', { n }) }) as HTMLTextAreaElement;
const node = (n: number) => document.querySelector(`[data-epic="${n}"]`) as HTMLElement;

// Role queries over the whole app are slow when the machine is loaded.
describe('columns view', { timeout: 30_000 }, () => {
  test('each feature is in its column; done ones show only on request', async () => {
    await open('#/harta?etapa=all&vedere=lista');
    expect([titles('mapReady'), titles('mapNext'), titles('mapLater'), titles('mapDone')]).toEqual([
      ['1', '5'],
      ['2'],
      ['3'],
      [],
    ]);
    expect(node(3).textContent).toContain(t('mapWaits'));
    expect(node(2).textContent).not.toContain(t('mapWaits'));
    fireEvent.click(column('mapDone').getByRole('button', { name: t('mapShowDone', { n: 1 }) }));
    await waitFor(() => expect(titles('mapDone')).toEqual(['4']), { timeout: 5000 });
  });

  test('selecting a feature marks and connects what it needs and unlocks, and lists its links, tasks and screens', async () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const left = Number(this.getAttribute('data-epic') ?? 0) * 100;
      return { left, right: left + 50, top: left, height: 20 } as DOMRect;
    });
    await open('#/harta?etapa=all&vedere=lista');
    fireEvent.click(button(/^Beta/));
    await waitFor(() => expect(node(2).getAttribute('data-mark')).toBe('selected'));
    expect([1, 3, 5].map((n) => node(n).getAttribute('data-mark'))).toEqual(['needs', 'unlocks', null]);
    const paths = [...document.querySelectorAll('.map-lines path')].map((p) => p.getAttribute('d'));
    // Epic 1 to the selected epic 2, then epic 2 to epic 3, each from the right edge to the left edge.
    expect(paths).toEqual(['M150,110 C175,110 175,210 200,210', 'M250,210 C275,210 275,310 300,310']);
    expect(screen.getByRole('heading', { name: t('mapNeeds', { n: 1 }) })).toBeTruthy();
    expect(screen.getByRole('heading', { name: t('mapUnlocks', { n: 1 }) })).toBeTruthy();
    expect(screen.getByRole('heading', { name: t('mapScreens', { n: 0 }) })).toBeTruthy();

    fireEvent.click(button(/^Alpha/));
    expect(await screen.findByText('SCR-001 Sign in')).toBeTruthy();
    fireEvent.click(button(t('mapClose')));
    await waitFor(() => expect(node(1).getAttribute('data-mark')).toBeNull());
    expect(document.querySelector('.map-lines')).toBeNull();
    expect(window.location.hash).not.toContain('f=');
  });

  test('picking builds the request, in either kind; copying says whether it worked; clearing removes it', async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    await open('#/harta?etapa=all&vedere=lista');
    expect(screen.queryByRole('textbox', { name: /Request for/ })).toBeNull();
    fireEvent.click(pickFeature('Beta'));
    fireEvent.click(pickFeature('Alpha'));
    expect(request(2).value).toBe('implement tasks 10, 20');

    fireEvent.click(button(t('mapDesign')));
    expect(request(2).value).toContain('- Epic 1 Alpha (F-001): SCR-001 Sign in (drawn)');
    fireEvent.click(button(t('mapCopy')));
    await screen.findByText(t('mapCopied'));
    expect(writeText).toHaveBeenCalledWith(request(2).value);

    writeText.mockRejectedValueOnce(new Error('refused'));
    fireEvent.click(button(t('mapCopy')));
    expect(await screen.findByText(t('mapCopyFailed'))).toBeTruthy();

    fireEvent.click(button(t('mapClear')));
    expect(screen.queryByRole('textbox', { name: /Request for/ })).toBeNull();
    expect((pickFeature('Beta') as HTMLInputElement).checked).toBe(false);
  });
});

describe('tree view', { timeout: 30_000 }, () => {
  test('draws linked features, lists loose ones, and lights the chain of the selected one', async () => {
    await open('#/harta?etapa=all');
    const region = within(screen.getByRole('region', { name: t('mapTree') }));
    expect(region.queryByRole('button', { name: /^Zeta/ })).toBeNull();
    expect(screen.getByRole('heading', { name: `${t('mapLoose')} 1` })).toBeTruthy();
    expect(region.getByRole('button', { name: /Alpha/ }).textContent).toContain(t('mapOpens', { n: 2 }));
    const branches = () => [...document.querySelectorAll('.tree-canvas path')];
    expect(branches().map((p) => p.getAttribute('data-mark'))).toEqual([null, null]);

    fireEvent.click(region.getByRole('button', { name: /Beta/ }));
    await waitFor(() => expect(node(2).getAttribute('data-mark')).toBe('selected'));
    expect([1, 3, 5].map((n) => node(n).getAttribute('data-mark'))).toEqual(['needs', 'unlocks', 'other']);
    expect(branches().map((p) => p.getAttribute('data-mark'))).toEqual(['lit', 'lit']);

    fireEvent.click(button(/^Zeta/));
    await waitFor(() => expect(node(5).getAttribute('data-mark')).toBe('selected'));
    expect(branches().map((p) => p.getAttribute('data-mark'))).toEqual(['dim', 'dim']);

    expect(screen.queryByRole('button', { name: /^Delta/ })).toBeNull();
    fireEvent.click(button(t('mapShowDone', { n: 1 })));
    expect(await screen.findByRole('button', { name: /^Delta/ })).toBeTruthy();
  });

  test('zoom stays between its limits; Ctrl+wheel zooms and a plain wheel does not', async () => {
    await open('#/harta?etapa=all');
    const region = screen.getByRole('region', { name: t('mapTree') });
    for (let i = 0; i < 10; i++) fireEvent.click(button(t('mapZoomIn')));
    expect(screen.getByText('150%')).toBeTruthy();
    for (let i = 0; i < 12; i++) fireEvent.click(button(t('mapZoomOut')));
    expect(screen.getByText('25%')).toBeTruthy();
    fireEvent.wheel(region, { deltaY: -100 });
    expect(screen.getByText('25%')).toBeTruthy();
    fireEvent.wheel(region, { deltaY: -100, ctrlKey: true });
    expect(await screen.findByText('27%')).toBeTruthy();
  });

  test('a mouse drag on the background pans; touch and a drag on a card do not', async () => {
    await open('#/harta?etapa=all');
    const region = screen.getByRole('region', { name: t('mapTree') });
    Object.defineProperty(region, 'scrollLeft', { writable: true, value: 100 });
    Object.defineProperty(region, 'scrollTop', { writable: true, value: 100 });
    const capture = vi.fn();
    Object.assign(region, { setPointerCapture: capture });
    const drag = (target: Element, pointerType: string) => {
      fireEvent.pointerDown(target, { pointerType, pointerId: 1, clientX: 50, clientY: 50 });
      fireEvent.pointerMove(region, { pointerType, pointerId: 1, clientX: 40, clientY: 20 });
      fireEvent.pointerUp(region, { pointerType, pointerId: 1 });
    };
    drag(region, 'touch');
    drag(node(1), 'mouse');
    expect([region.scrollLeft, region.scrollTop]).toEqual([100, 100]);
    drag(region, 'mouse');
    expect([region.scrollLeft, region.scrollTop]).toEqual([110, 130]);
    expect(capture).toHaveBeenCalledTimes(1);
    // Released: a later move changes nothing.
    fireEvent.pointerMove(region, { pointerType: 'mouse', clientX: 0, clientY: 0 });
    expect([region.scrollLeft, region.scrollTop]).toEqual([110, 130]);
  });
});
