// DP-05 (WS-18, WS-19): the read-only verified-progress view rendered from the build-time projection. The ledgers
// and mapping below are synthetic fixtures run through the real projection (progress.mjs); they carry no authority.
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Progress as ProgressData } from '../../../docs/research/dashboard/app/src/data.ts';
import { projectProgress } from '../../../docs/research/dashboard/workspace/model/progress.mjs';

const app = vi.hoisted(() => ({ lang: 'en' as 'en' | 'ro', progress: undefined as unknown }));
vi.mock('../../../docs/research/dashboard/app/src/ctx.tsx', () => ({
  useApp: () => ({ lang: app.lang, data: { plan: { progress: app.progress } } }),
  useLocale: () => (app.lang === 'ro' ? 'ro-RO' : 'en-US'),
  useT: () => (key: string) => (key === 'navWorkspace' ? 'Workspace' : key),
}));

const { Progress } = await import('../../../docs/research/dashboard/app/src/views/Progress.tsx');

const sha = 'd'.repeat(40);
const approved = { state: 'owner-approved', date: '2026-12-14' };
const entry = (task: string, pkg: string, approval: Record<string, string> = approved) => ({
  task,
  package: pkg,
  basis: 'explicit-source-statement',
  source: { path: 'docs/source.md', revision: sha, quote: `${task} to ${pkg}` },
  recordedBy: 'fixture',
  approval,
});
type Row = { id: string; title: string; status: string; evidence: string };
function fixture(rows: Row[], mappings = [entry('PT-001', 'WP-010'), entry('PT-002', 'WP-011')]) {
  return projectProgress({
    tasks: [
      { id: 'PT-001', title: 'Task one', milestone: 'PM-01' },
      { id: 'PT-002', title: 'Task two', milestone: 'PM-01' },
      // PT-003 shares a test id with the Done WP-012 but has no mapping: it stays unmapped.
      { id: 'PT-003', title: 'Task three, tests T-131', milestone: 'PM-02' },
    ],
    milestones: [
      { id: 'PM-01', name: 'First', gates: ['QG-01'] },
      { id: 'PM-02', name: 'Second', gates: [] },
    ],
    mapping: { schemaVersion: 1, revision: 3, mappings },
    app: { rows, ids: ['WP-010', 'WP-011', 'WP-012'] },
    workspace: { rows: [{ id: 'WS-18', title: 'Mapping', status: 'Done', evidence: 'PR #71 — tests' }] },
    delivery: { rows: [{ id: 'DP-05', title: 'Sync', status: 'Partially done', evidence: 'PR #71 — partial' }] },
  }) as ProgressData;
}
const rows: Row[] = [
  { id: 'WP-010', title: 'Package ten', status: 'Done', evidence: 'Merged in PR #12' },
  { id: 'WP-011', title: 'Package eleven', status: 'Done', evidence: 'looks finished' },
  { id: 'WP-012', title: 'Package twelve', status: 'Done', evidence: 'CI run 48259894570: T-131 passes' },
];

beforeEach(() => {
  app.lang = 'en';
  app.progress = fixture(rows);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const metric = (label: string) => screen.getByText(label, { selector: '.kpi .t' }).closest('.kpi') as HTMLElement;

test('WS-T-18 WS-T-18-01 shows each mapping with its source path, revision and quoted statement', () => {
  render(<Progress />);
  const mapping = screen.getByRole('region', { name: 'PT→WP mapping' });
  expect(within(mapping).getByText('Mapping file revision 3')).toBeTruthy();
  const link = within(mapping).getAllByRole('link', { name: `docs/source.md@${sha.slice(0, 7)}` })[0];
  expect(link?.getAttribute('href')).toBe(`https://github.com/chiriacsergiucs-v2/RitM/blob/${sha}/docs/source.md`);
  expect(within(mapping).getByText(/“PT-001 to WP-010”/)).toBeTruthy();
  expect(within(mapping).getAllByText('Owner-approved')).toHaveLength(2);
});

test('WS-T-19-02 a pending mapping shows as awaiting the owner and its completion stays unknown', () => {
  app.progress = fixture(
    [{ id: 'WP-010', title: 'A', status: 'Done', evidence: 'PR #1' }],
    [entry('PT-001', 'WP-010', { state: 'pending' })],
  );
  render(<Progress />);
  const mapping = screen.getByRole('region', { name: 'PT→WP mapping' });
  expect(within(mapping).getByText('Awaiting the owner')).toBeTruthy();
  expect(within(mapping).queryByText('Verified')).toBeNull();
  expect(within(metric('Verified completion (lower bound)')).getByText(/^0 of 3\./)).toBeTruthy();
});

test('G-126 the progress view has no WCAG 2.2 A or AA violation the AccessLint engine can find in jsdom', () => {
  const { container } = render(<Progress />);
  expect(container).toBeAccessible();
});

test('WS-T-18-02 a task that only shares a test id with a Done package is counted unmapped, never complete', () => {
  render(<Progress />);
  expect(within(metric('Unmapped')).getByText('1')).toBeTruthy();
  const mapping = screen.getByRole('region', { name: 'PT→WP mapping' });
  expect(within(mapping).queryByText(/PT-003/)).toBeNull();
  expect(within(metric('Verified completion (lower bound)')).getByText(/^1 of 3\./)).toBeTruthy();
});

test('WS-T-18-03 every rendered mapping names exactly one package for its task', () => {
  render(<Progress />);
  const cards = within(screen.getByRole('region', { name: 'PT→WP mapping' })).getAllByRole('listitem');
  expect(cards).toHaveLength(2);
  for (const card of cards) {
    const packages = within(card).getByText('Package', { selector: 'dt' }).nextElementSibling?.textContent ?? '';
    expect(packages.match(/WP-\d{3}/g)).toHaveLength(1);
  }
});

test('WS-T-18-04 mapping coverage is shown on its own, separate from evidence and completion', () => {
  render(<Progress />);
  expect(within(metric('PT→WP mapping coverage')).getByText('66.7%')).toBeTruthy();
  expect(within(metric('PT→WP mapping coverage')).getByText('2 of 3')).toBeTruthy();
  expect(within(metric('Sufficient evidence among mapped tasks')).getByText('50%')).toBeTruthy();
});

test('WS-T-19 WS-T-19-01 mapping and evidence availability are distinct per task', () => {
  render(<Progress />);
  const mapping = screen.getByRole('region', { name: 'PT→WP mapping' });
  const [one, two] = within(mapping).getAllByRole('listitem') as [HTMLElement, HTMLElement];
  expect(within(one).getByText('Sufficient')).toBeTruthy();
  expect(within(one).getByText('Verified')).toBeTruthy();
  expect(within(two).getByText('Insufficient')).toBeTruthy();
  expect(within(two).getByText('Unknown')).toBeTruthy();
});

test('WS-T-19-02 a Done row without a verifiable reference is shown as unverified, never as Done', () => {
  render(<Progress />);
  const board = screen.getByRole('region', { name: 'App work packages (docs/backlog.md)' });
  const done = within(board).getByRole('region', { name: 'Done (2)' });
  const unverified = within(board).getByRole('region', { name: 'Done, unverified (1)' });
  expect(within(unverified).getByText('WP-011')).toBeTruthy();
  expect(within(done).queryByText('WP-011')).toBeNull();
  expect(within(metric('Verified completion (lower bound)')).getByText(/lower bound, not the actual/)).toBeTruthy();
});

test('WS-T-19-03 shows N/A for a zero denominator and keeps unknown apart from unmapped', () => {
  app.progress = fixture(rows, []);
  render(<Progress />);
  expect(within(metric('Sufficient evidence among mapped tasks')).getByText('N/A')).toBeTruthy();
  expect(within(metric('Sufficient evidence among mapped tasks')).getByText('0 of 0')).toBeTruthy();
  expect(within(metric('Unmapped')).getByText('3')).toBeTruthy();
  expect(within(metric('Mapped, status unknown')).getByText('0')).toBeTruthy();
  expect(screen.getByText('No explicit mapping recorded.')).toBeTruthy();
});

test('WS-T-19-04 a milestone with every task verified stays unknown without exit-gate evidence', () => {
  app.progress = fixture(rows.map((row) => ({ ...row, evidence: 'PR #1' })));
  render(<Progress />);
  const milestones = screen.getByRole('region', { name: 'Milestones and exit gates' });
  const first = within(milestones).getByRole('link', { name: 'PM-01 First' }).closest('li') as HTMLElement;
  expect(within(first).getByText('100% · 2 of 2')).toBeTruthy();
  expect(within(first).getByText('QG-01')).toBeTruthy();
  expect(within(first).getByText('None')).toBeTruthy();
  expect(within(first).getByText('Unknown')).toBeTruthy();
  expect(within(first).queryByText('Complete')).toBeNull();
});

test('WS-T-19-05 the board is read only: no buttons, inputs, drag handles or requests', () => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  const { container } = render(<Progress />);
  expect(container.querySelectorAll('button, input, select, textarea, [draggable="true"], form')).toHaveLength(0);
  const board = screen.getByRole('region', { name: 'Status board (read only)' });
  expect(within(board).getAllByRole('region', { name: /\(\d+\)$/ }).length).toBe(21);
  expect(request).not.toHaveBeenCalled();
});

test('WS-T-19 renders in Romanian with the same structure', () => {
  app.lang = 'ro';
  render(<Progress />);
  expect(screen.getByRole('heading', { level: 1, name: 'Progres verificat' })).toBeTruthy();
  expect(screen.getByRole('region', { name: 'Corespondența PT→WP' })).toBeTruthy();
  expect(within(metric('Acoperire a corespondenței PT→WP')).getByText(/^66,7\s%$/)).toBeTruthy();
});
